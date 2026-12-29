# SeatGeek CTA auto-add log

Generated: 2026-12-29T18:20:28.367Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6988
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6977
- Events already carrying a valid SeatGeek URL: 4248
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4239
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2738
- Eligible (upcoming, resolvable local date) after pre-API filtering: 1
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20816)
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
- 4248 event(s) already carried valid SeatGeek URLs before this run, including 4239 enrichment-eligible event(s).
- This run queried only the 2738 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-bigbang-2027-inglewood-vvg1iz_4d3i_ng | BIGBANG | 2027-03-13 | Inglewood | https://seatgeek.com/bigbang-tickets/inglewood-california-sofi-stadium-2027-03-13-7-pm/concert/18742067 |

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

Generated: 2026-12-29T18:23:09.004Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7080
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7069
- Events already carrying a valid SeatGeek URL: 4270
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4261
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2808
- Eligible (upcoming, resolvable local date) after pre-API filtering: 24
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20816)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 8
- Events skipped: 3
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-deftones-2027-ridgefield-vvg1hz_pkr1dlz
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'deftones' --max-api-calls 50 --resume-from 'tm-deftones-2027-ridgefield-vvg1hz_pkr1dlz'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- city_or_metro_match_failed: 2
- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 8` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4270 event(s) already carried valid SeatGeek URLs before this run, including 4261 enrichment-eligible event(s).
- This run queried only the 2808 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-deftones-2027-dallas-vvg1yz_pojf4p4 | Deftones | 2027-05-05 | Dallas | https://seatgeek.com/deftones-tickets/dallas-texas-dos-equis-pavilion-2027-05-05-7-pm/concert/18760666 |
| tm-deftones-2027-san-antonio-g5diz_p9wbnqa | Deftones | 2027-05-06 | San Antonio | https://seatgeek.com/deftones-tickets/san-antonio-texas-frost-bank-center-2027-05-06-7-pm/concert/18760665 |
| tm-deftones-2027-the-woodlands-g5diz_pp2vhky | Deftones | 2027-05-08 | The Woodlands | https://seatgeek.com/deftones-tickets/the-woodlands-texas-the-cynthia-woods-mitchell-pavilion-presented-by-huntsman-2027-05-08-7-pm/concert/18760667 |
| tm-deftones-2027-albuquerque-g5vzz_ppeinsj | Deftones | 2027-05-10 | Albuquerque | https://seatgeek.com/deftones-tickets/albuquerque-new-mexico-first-financial-credit-union-amphitheater-2027-05-10-7-pm/concert/18760668 |
| tm-deftones-2027-phoenix-1a_zk4pgkexsuym | Deftones | 2027-05-12 | Phoenix | https://seatgeek.com/deftones-tickets/phoenix-arizona-talking-stick-resort-amphitheatre-2027-05-12-7-pm/concert/18760669 |
| tm-deftones-2027-wheatland-g5vyz_poagxh_ | Deftones | 2027-05-16 | Wheatland | https://seatgeek.com/deftones-tickets/wheatland-california-toyota-amphitheatre-2027-05-16-7-pm/concert/18760670 |
| tm-deftones-2027-concord-g5vyz_poavmx7 | Deftones | 2027-05-26 | Concord | https://seatgeek.com/deftones-tickets/concord-california-toyota-pavilion-at-concord-2027-05-26-7-pm/concert/18760672 |
| tm-deftones-2027-auburn-vvg1hz_pp22vor | Deftones | 2027-05-28 | Auburn | https://seatgeek.com/deftones-tickets/auburn-washington-white-river-amphitheatre-2027-05-28-7-pm/concert/18760677 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-deftones-2027-hollywood-vvg1iz_penmg6y | Deftones | 2027-05-18 | Hollywood | city_or_metro_match_failed | https://seatgeek.com/deftones-tickets/los-angeles-california-hollywood-bowl-2027-05-18-7-pm/concert/18760671 |
| tm-deftones-2027-hollywood-vvg1iz_9d2v7ij | Deftones | 2027-05-19 | Hollywood | city_or_metro_match_failed | https://seatgeek.com/deftones-tickets/los-angeles-california-hollywood-bowl-2027-05-19-7-pm/concert/18784681 |
| tm-deftones-2027-ridgefield-vvg1hz_pkr1dlz | Deftones | 2027-05-29 | Ridgefield | api_call_limit_not_checked | - |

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

Generated: 2026-12-29T18:25:19.389Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7123
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7112
- Events already carrying a valid SeatGeek URL: 4290
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4281
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2831
- Eligible (upcoming, resolvable local date) after pre-API filtering: 14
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
- Next resume showId: tm-iron-maiden-2027-atlanta-vvg1zz_funow2g
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'iron-maiden' --max-api-calls 50 --resume-from 'tm-iron-maiden-2027-atlanta-vvg1zz_funow2g'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4290 event(s) already carried valid SeatGeek URLs before this run, including 4281 enrichment-eligible event(s).
- This run queried only the 2831 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-iron-maiden-2027-tacoma-vvg1hz_flwrsb3 | Iron Maiden | 2027-04-14 | Tacoma | https://seatgeek.com/iron-maiden-tickets/tacoma-washington-tacoma-dome-2027-04-14-6-30-pm/concert/18691904 |
| tm-iron-maiden-2027-vancouver-1av7z_fgkmwymgw | Iron Maiden | 2027-04-16 | Vancouver | https://seatgeek.com/iron-maiden-tickets/vancouver-canada-rogers-arena-2027-04-16-6-30-pm/concert/18691907 |
| tm-iron-maiden-2027-portland-vvg1hz_fujy6d7 | Iron Maiden | 2027-04-18 | Portland | https://seatgeek.com/iron-maiden-tickets/portland-oregon-moda-center-2027-04-18-6-30-pm/concert/18691903 |
| tm-iron-maiden-2027-wheatland-g5vyz_fs9momi | Iron Maiden | 2027-04-20 | Wheatland | https://seatgeek.com/iron-maiden-tickets/wheatland-california-toyota-amphitheatre-2027-04-20-6-30-pm/concert/18691906 |
| tm-iron-maiden-2027-chula-vista-vvg1iz_fllobjx | Iron Maiden | 2027-04-22 | Chula Vista | https://seatgeek.com/iron-maiden-tickets/chula-vista-california-north-island-credit-union-amphitheatre-2027-04-22-6-30-pm/concert/18691908 |
| tm-iron-maiden-2027-san-bernardino-vv170z_fgkwzebhh | Iron Maiden | 2027-04-24 | San Bernardino | https://seatgeek.com/iron-maiden-tickets/san-bernardino-california-glen-helen-amphitheater-2027-04-24-5-pm/concert/18691905 |
| tm-iron-maiden-2027-phoenix-1av0z_fgkwdgup6 | Iron Maiden | 2027-04-26 | Phoenix | https://seatgeek.com/iron-maiden-tickets/phoenix-arizona-talking-stick-resort-amphitheatre-2027-04-26-6-30-pm/concert/18691913 |
| tm-iron-maiden-2027-dallas-vvg1yz_fsslx_w | Iron Maiden | 2027-04-28 | Dallas | https://seatgeek.com/iron-maiden-tickets/dallas-texas-dos-equis-pavilion-2027-04-28-8-pm/concert/18691915 |
| tm-iron-maiden-2027-tampa-vvg1vz_fbeydvl | Iron Maiden | 2027-05-01 | Tampa | https://seatgeek.com/iron-maiden-tickets/tampa-florida-benchmark-international-arena-2027-05-01-7-pm/concert/18691919 |
| tm-iron-maiden-2027-west-palm-beach-vvg1vz_fsogfnx | Iron Maiden | 2027-05-02 | West Palm Beach | https://seatgeek.com/iron-maiden-tickets/west-palm-beach-florida-ithink-financial-amphitheatre-2027-05-02-6-30-pm/concert/18691921 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-iron-maiden-2027-atlanta-vvg1zz_funow2g | Iron Maiden | 2027-05-05 | Atlanta | api_call_limit_not_checked | - |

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

Generated: 2026-12-29T18:21:34.028Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7052
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7041
- Events already carrying a valid SeatGeek URL: 4258
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4249
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2792
- Eligible (upcoming, resolvable local date) after pre-API filtering: 64
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 3 of 3 (key 20816)
- Runs needed to check every eligible event once: 3
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 10
- Events skipped: 1
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-matchbox-twenty-2027-montreal-1aszk4zgkei04md
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'matchbox-twenty' --max-api-calls 50 --resume-from 'tm-matchbox-twenty-2027-montreal-1aszk4zgkei04md'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4258 event(s) already carried valid SeatGeek URLs before this run, including 4249 enrichment-eligible event(s).
- This run queried only the 2792 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-matchbox-twenty-2027-charleston-g5evz_flnltwd | Matchbox Twenty | 2027-08-07 | Charleston | https://seatgeek.com/matchbox-twenty-tickets/charleston-south-carolina-credit-one-stadium-2027-08-07-7-30-pm/concert/18675186 |
| tm-matchbox-twenty-2027-raleigh-g5evz_fkt4tju | Matchbox Twenty | 2027-08-08 | Raleigh | https://seatgeek.com/matchbox-twenty-tickets/raleigh-north-carolina-coastal-credit-union-music-park-at-walnut-creek-2027-08-08-7-30-pm/concert/18675188 |
| tm-matchbox-twenty-2027-cuyahoga-falls-vv1aazk4agkd8bynd | Matchbox Twenty | 2027-08-11 | Cuyahoga Falls | https://seatgeek.com/matchbox-twenty-tickets/cuyahoga-falls-ohio-blossom-music-center-2027-08-11-7-30-pm/concert/18675192 |
| tm-matchbox-twenty-2027-grand-rapids-vv1afzk46gkdo46mj | Matchbox Twenty | 2027-08-12 | Grand Rapids | https://seatgeek.com/matchbox-twenty-tickets/grand-rapids-michigan-acrisure-amphitheater-2027-08-12-7-30-pm/concert/18675193 |
| tm-matchbox-twenty-2027-calgary-1av7z_9gkrfeyww | Matchbox Twenty | 2027-09-29 | Calgary | https://seatgeek.com/matchbox-twenty-tickets/calgary-canada-epcor-centre-2027-09-29-7-30-pm/concert/19019133 |
| tm-matchbox-twenty-2027-edmonton-1av7z_9-w8vzd8a1 | Matchbox Twenty | 2027-09-30 | Edmonton | https://seatgeek.com/matchbox-twenty-tickets/edmonton-canada-rogers-place-2027-09-30-7-30-pm/concert/19018885 |
| tm-matchbox-twenty-2027-saskatoon-16ozk4yrpza2av6g | Matchbox Twenty | 2027-10-02 | Saskatoon | https://seatgeek.com/matchbox-twenty-tickets/saskatoon-canada-sasktel-centre-2027-10-02-7-30-pm/concert/19013489 |
| tm-matchbox-twenty-2027-winnipeg-1av7z_9gky-roqo | Matchbox Twenty | 2027-10-03 | Winnipeg | https://seatgeek.com/matchbox-twenty-tickets/winnipeg-canada-canada-life-centre-2027-10-03-7-30-pm/concert/19013493 |
| tm-matchbox-twenty-2027-london-15vzz_9j8v0_s | Matchbox Twenty | 2027-10-06 | London | https://seatgeek.com/matchbox-twenty-tickets/london-canada-canada-life-place-2027-10-06-7-30-pm/concert/19013483 |
| tm-matchbox-twenty-2027-hamilton-1a8zk4ggkdjlu0z | Matchbox Twenty | 2027-10-07 | Hamilton | https://seatgeek.com/matchbox-twenty-tickets/hamilton-canada-td-coliseum-2027-10-07-7-30-pm/concert/19013512 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-matchbox-twenty-2027-montreal-1aszk4zgkei04md | Matchbox Twenty | 2027-10-08 | Montreal | api_call_limit_not_checked | - |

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

Generated: 2026-12-29T18:24:13.863Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7109
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7098
- Events already carrying a valid SeatGeek URL: 4280
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4271
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2827
- Eligible (upcoming, resolvable local date) after pre-API filtering: 29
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
- Next resume showId: tm-papa-roach-2027-cincinnati-1avbz_fgknwrmji
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'papa-roach' --max-api-calls 50 --resume-from 'tm-papa-roach-2027-cincinnati-1avbz_fgknwrmji'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4280 event(s) already carried valid SeatGeek URLs before this run, including 4271 enrichment-eligible event(s).
- This run queried only the 2827 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-papa-roach-2027-biloxi-g5viz_fxqhd9z | Papa Roach | 2027-05-11 | Biloxi | https://seatgeek.com/papa-roach-tickets/biloxi-mississippi-mississippi-coast-coliseum-2027-05-11-7-pm/concert/18696595 |
| tm-papa-roach-2027-alpharetta-vvg1zz_fv79-eq | Papa Roach | 2027-05-13 | Alpharetta | https://seatgeek.com/papa-roach-tickets/alpharetta-georgia-ameris-bank-amphitheatre-2027-05-13-7-pm/concert/18696597 |
| tm-papa-roach-2027-tampa-vvg1vz_fbrhpox | Papa Roach | 2027-05-15 | Tampa | https://seatgeek.com/papa-roach-tickets/tampa-florida-midflorida-credit-union-amphitheatre-2027-05-15-7-pm/concert/18696598 |
| tm-papa-roach-2027-charlotte-g5evz_fsyvfcn | Papa Roach | 2027-05-18 | Charlotte | https://seatgeek.com/papa-roach-tickets/charlotte-north-carolina-truliant-amphitheater-2027-05-18-6-pm/concert/18696596 |
| tm-papa-roach-2027-baltimore-1avfz_fgkbyqeqg | Papa Roach | 2027-05-19 | Baltimore | https://seatgeek.com/papa-roach-tickets/baltimore-maryland-the-paramount-baltimore-2027-05-19-7-pm/concert/18696599 |
| tm-papa-roach-2027-brooklyn-1adzz_fgki_smi_ | Papa Roach | 2027-05-21 | Brooklyn | https://seatgeek.com/papa-roach-tickets/brooklyn-new-york-barclays-center-2027-05-21-7-pm/concert/18696607 |
| tm-papa-roach-2027-uncasville-g5vvz_fdusp0g | Papa Roach | 2027-05-22 | Uncasville | https://seatgeek.com/papa-roach-tickets/uncasville-connecticut-mohegan-sun-arena-2027-05-22-7-pm/concert/18696608 |
| tm-papa-roach-2027-pittsburgh-1avbz_fgkuyniay | Papa Roach | 2027-05-24 | Pittsburgh | https://seatgeek.com/papa-roach-tickets/pittsburgh-pennsylvania-citizens-live-at-the-wylie-2027-05-24-7-pm/concert/18696611 |
| tm-papa-roach-2027-indianapolis-vv17fz_fgkshyvbz | Papa Roach | 2027-05-26 | Indianapolis | https://seatgeek.com/papa-roach-tickets/indianapolis-indiana-everwise-amphitheater-at-white-river-state-park-2027-05-26-7-pm/concert/18696612 |
| tm-papa-roach-2027-milwaukee-vv17jz_fgkui2pgv | Papa Roach | 2027-05-27 | Milwaukee | https://seatgeek.com/papa-roach-tickets/milwaukee-wisconsin-bmo-pavilion-2027-05-27-7-pm/concert/18696615 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-papa-roach-2027-cincinnati-1avbz_fgknwrmji | Papa Roach | 2027-05-29 | Cincinnati | api_call_limit_not_checked | - |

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

Generated: 2026-12-29T18:26:24.380Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7142
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7131
- Events already carrying a valid SeatGeek URL: 4298
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4289
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2842
- Eligible (upcoming, resolvable local date) after pre-API filtering: 19
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20816)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 8
- Events skipped: 3
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-stick-figure-2027-virginia-beach-vvg17z_5sfunlj
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'stick-figure' --max-api-calls 50 --resume-from 'tm-stick-figure-2027-virginia-beach-vvg17z_5sfunlj'
- Accepted venue mismatches: 0
- Conflicts found: 1

## Skipped reasons

- city_or_metro_match_failed: 1
- conflicting_same_date_city_candidates: 1
- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 8` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4298 event(s) already carried valid SeatGeek URLs before this run, including 4289 enrichment-eligible event(s).
- This run queried only the 2842 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-stick-figure-2027-phoenix-17k8v0g65wb3m1u | Stick Figure | 2027-06-03 | Phoenix | https://seatgeek.com/stick-figure-tickets/phoenix-arizona-talking-stick-resort-amphitheatre-2027-06-03-6-30-pm/concert/18280805 |
| tm-stick-figure-2027-morrison-z7r9jz1aa7-a_ | Stick Figure | 2027-06-07 | Morrison | https://seatgeek.com/stick-figure-tickets/morrison-colorado-red-rocks-amphitheatre-2027-06-07-6-pm/concert/18706514 |
| tm-stick-figure-2027-shakopee-17f8v0g65uxpejg | Stick Figure | 2027-06-09 | Shakopee | https://seatgeek.com/stick-figure-tickets/shakopee-minnesota-mystic-lake-amphitheater-2027-06-09-6-30-pm/concert/18280808 |
| tm-stick-figure-2027-grand-rapids-vvg1oz_5mnr9lx | Stick Figure | 2027-06-11 | Grand Rapids | https://seatgeek.com/stick-figure-tickets/grand-rapids-michigan-acrisure-amphitheater-2027-06-11-6-30-pm/concert/18280807 |
| tm-stick-figure-2027-bethel-k7vgf_fdvn6c3 | Stick Figure | 2027-06-13 | Bethel | https://seatgeek.com/stick-figure-tickets/bethel-new-york-bethel-woods-center-for-the-arts-2027-06-13-6-30-pm/concert/18702935 |
| tm-stick-figure-2027-wantagh-g5vvz_5mkonw_ | Stick Figure | 2027-06-20 | Wantagh | https://seatgeek.com/stick-figure-tickets/wantagh-new-york-northwell-health-at-jones-beach-theater-2027-06-20-6-30-pm/concert/18280810 |
| tm-stick-figure-2027-gilford-vvg17z_5m32h37 | Stick Figure | 2027-06-22 | Gilford | https://seatgeek.com/stick-figure-tickets/gilford-new-hampshire-banknh-pavilion-2027-06-22-6-30-pm/concert/18280817 |
| tm-stick-figure-2027-bristow-17a8v0g65zyeldi | Stick Figure | 2027-06-24 | Bristow | https://seatgeek.com/stick-figure-tickets/bristow-virginia-jiffy-lube-live-2027-06-24-6-30-pm/concert/18280818 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-stick-figure-2027-englewood-z7r9jz1a7pdzg | Stick Figure | 2027-06-05 | Englewood | city_or_metro_match_failed | https://seatgeek.com/stick-figure-tickets/greenwood-village-colorado-fiddler-s-green-4-2027-06-05-6-30-pm/concert/18280806 |
| tm-stick-figure-2027-mansfield-vvg17z_5uacj_l | Stick Figure | 2027-06-18 | Mansfield | conflicting_same_date_city_candidates | https://seatgeek.com/stick-figure-tickets/mansfield-massachusetts-xfinity-center-ma-2027-06-18-6-30-pm/concert/18280809 |
| tm-stick-figure-2027-virginia-beach-vvg17z_5sfunlj | Stick Figure | 2027-06-26 | Virginia Beach | api_call_limit_not_checked | - |

## Accepted venue mismatches

- None

## Conflicts found

- tm-stick-figure-2027-mansfield-vvg17z_5uacj_l (Stick Figure, 2027-06-18, Mansfield)
  - 100: https://seatgeek.com/stick-figure-tickets/mansfield-massachusetts-xfinity-center-ma-2027-06-18-10-30-pm/concert/18750671

## Rate-limited / not checked

- None

## API/environment failures

- None

## Skipped before any API call

Enrichment-eligible events missing a SeatGeek URL that this run deliberately did not query. Past events can never gain a useful CTA; an unresolvable venue-local date would make the SeatGeek date filter search the wrong night, so it is never guessed.

- None
# SeatGeek CTA auto-add log

Generated: 2026-12-29T18:22:03.480Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7056
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7045
- Events already carrying a valid SeatGeek URL: 4262
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4253
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2792
- Eligible (upcoming, resolvable local date) after pre-API filtering: 4
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20816)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 4
- Events checked by this run: 4
- API calls made: 20
- Rate-limit responses: 0
- URLs added: 4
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

- `URLs added: 4` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4262 event(s) already carried valid SeatGeek URLs before this run, including 4253 enrichment-eligible event(s).
- This run queried only the 2792 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-system-of-a-down-2027-pasadena-vvg1iz_fhdshbp | System Of A Down | 2027-06-05 | Pasadena | https://seatgeek.com/system-of-a-down-tickets/pasadena-california-rose-bowl-stadium-2027-06-05-6-30-pm/concert/18696576 |
| tm-system-of-a-down-2027-pasadena-vvg1iz_4qcapgz | System Of A Down | 2027-06-06 | Pasadena | https://seatgeek.com/system-of-a-down-tickets/pasadena-california-rose-bowl-stadium-2027-06-06-6-30-pm/concert/18715521 |
| tm-system-of-a-down-2027-pasadena-vvg1iz_4qc5juv | System Of A Down | 2027-06-10 | Pasadena | https://seatgeek.com/system-of-a-down-tickets/pasadena-california-rose-bowl-stadium-2027-06-10-6-30-pm/concert/18715555 |
| tm-system-of-a-down-2027-pasadena-vvg1iz_4qccku2 | System Of A Down | 2027-06-12 | Pasadena | https://seatgeek.com/system-of-a-down-tickets/pasadena-california-rose-bowl-stadium-2027-06-12-6-30-pm/concert/18724616 |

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
