# SeatGeek CTA verification log

Generated: 2026-11-30T00:29:15.681Z

Written by `scripts/verify-seatgeek-events.mjs`. Identity anchor: the
registry-verified `seatgeek_performer_id`; date anchor: UTC-instant match
(±3h) between the event `datetime_iso` and the SeatGeek `datetime_utc`.

## Run summary

- Mode: apply
- Events selected: 2143 (needs_recheck: 749, provenance backfill: 11, stale re-check: 2061)
- Events skipped before API checks: 941
- API calls made: 800
- Verified provenance written: 693
- URLs added: 2
- URLs corrected: 0
- URLs cleared: 19
- Provenance un-verified: 4
- Conflicts (ambiguous, untouched): 2
- No qualifying listing: 57
- Transient API errors (untouched, retried next run): 0
- Stopped early: api_call_limit_reached

## Outcomes

| showId | artist | action | SeatGeek id | url | notes |
| --- | --- | --- | --- | --- | --- |
| tm-yuri-2026-hidalgo-g5diz_23smn63 | yuri | verify (applied) | 18426181 | https://seatgeek.com/yuri-tickets/hidalgo-texas-payne-arena-2026-11-29-8-pm/concert/18426181 | - |
| tm-chris-tomlin-2026-daytona-beach-z7r9jz1aav44a | chris-tomlin | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-tommy-emmanuel-2026-newberry-z7r9jz1aavs4z | tommy-emmanuel | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-pink-martini-2026-redding-z7r9jz1a7ps3o | pink-martini | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-blue-october-2026-oklahoma-city-z7r9jz1a7-v0b | blue-october | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-beartooth-2026-new-orleans-g5viz_1lu2gm0 | beartooth | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-luke-bryan-2026-las-vegas-1avjz_agkws6gfv | luke-bryan | clear (applied) | - | - | stored URL failed: event instants differ by -12.5h (tolerance ±3h) — likely a different night; no qualifying replacement found |
| tm-missio-2026-seattle-z7r9jz1aaziv3 | missio | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-pink-martini-2026-philadelphia-z7r9jz1a70ppv | pink-martini | clear (applied) | - | - | stored URL failed: venue mismatch: 'Marian Anderson Hall - Kimmel Center' vs 'Kimmel Center - Miller Theater'; no qualifying replacement found |
| tm-yacht-rock-revue-2027-huntington-k7vgf_31y4afw | yacht-rock-revue | clear (applied) | - | - | stored URL failed: venue mismatch: 'The Paramount in concert with Northwell' vs 'The Paramount - Huntington'; no qualifying replacement found |
| tm-yacht-rock-revue-2027-huntington-k7vgf_31ykyfq | yacht-rock-revue | clear (applied) | - | - | stored URL failed: venue mismatch: 'The Paramount in concert with Northwell' vs 'The Paramount - Huntington'; no qualifying replacement found |
| tm-yacht-rock-revue-2027-huntington-k7vgf_31y3tkt | yacht-rock-revue | clear (applied) | - | - | stored URL failed: venue mismatch: 'The Paramount in concert with Northwell' vs 'The Paramount - Huntington'; no qualifying replacement found |
| tm-pink-martini-2027-athens-z7r9jz1a7pv8_ | pink-martini | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-atmosphere-2027-grand-junction-z7r9jz1aaezfe | atmosphere | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-air-supply-2027-daytona-beach-z7r9jz1a7pozg | air-supply | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-grace-potter-2027-patchogue-z7r9jz1aaak_x | grace-potter | clear (applied) | - | - | stored URL failed: venue mismatch: 'Patchogue Theater' vs 'Patchogue Theatre for the Performing Arts'; no qualifying replacement found |
| tm-simple-plan-2027-victoria-z7r9jz1aae__3 | simple-plan | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-chelsea-cutler-2027-saint-petersburg-z7r9jz1aae_gk | chelsea-cutler | clear (applied) | - | - | stored URL failed: event instants differ by -15.5h (tolerance ±3h) — likely a different night; no qualifying replacement found |
| tm-chelsea-cutler-2027-atlanta-z7r9jz1aae_gf | chelsea-cutler | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-tommy-emmanuel-2027-rochester-z7r9jz1aavsp7 | tommy-emmanuel | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-chelsea-cutler-2027-nashville-z7r9jz1aaefb3 | chelsea-cutler | clear (applied) | - | - | stored URL failed: event instants differ by -16.5h (tolerance ±3h) — likely a different night; no qualifying replacement found |
| tm-mat-kearney-2027-kalispell-z7r9jz1aazpfi | mat-kearney | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-valley-2027-waterloo-z7r9jz1aavzft | valley | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-pink-martini-2027-cincinnati-z7r9jz1a7pp4b | pink-martini | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-missio-2027-brooklyn-z7r9jz1aazivx | missio | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-grace-potter-2027-st-paul-z7r9jz1aaak_e | grace-potter | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-chelsea-cutler-2027-boston-z7r9jz1aaefp9 | chelsea-cutler | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-dylan-scott-2026-milwaukee-z7r9jz1aavse9 | dylan-scott | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-foreigner-2027-daytona-beach-z7r9jz1aaedca | foreigner | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-chelsea-cutler-2027-columbus-z7r9jz1aaef0s | chelsea-cutler | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-hollywood-undead-2027-london-g5dzz_kxga-ng | hollywood-undead | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-elevation-worship-2027-portland-vvg1hz_3xxsikj | elevation-worship | verify (applied) | 18723497 | https://seatgeek.com/elevation-worship-tickets/portland-oregon-moda-center-2027-02-27-7-pm/concert/18723497 | - |
| tm-chelsea-cutler-2027-denver-z7r9jz1aae_g4 | chelsea-cutler | clear (applied) | - | - | stored URL failed: event instants differ by -16.5h (tolerance ±3h) — likely a different night; no qualifying replacement found |
| tm-daughtry-2027-orono-z7r9jz1aae836 | daughtry | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-hazlett-2027-oslo-z698xzb_z16v-jveop | hazlett | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-dinosaur-jr-2027-chicago-z7r9jz1aaedov | dinosaur-jr | clear (applied) | - | - | stored URL failed: venue mismatch: 'Vic Theatre' vs 'The WIP Theater'; no qualifying replacement found |
| tm-valley-2027-denver-z7r9jz1aavzfu | valley | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-chelsea-cutler-2027-san-francisco-z7r9jz1aae_gp | chelsea-cutler | clear (applied) | - | - | stored URL failed: event instants differ by -16.5h (tolerance ±3h) — likely a different night; no qualifying replacement found |
| tm-pink-martini-2027-pittsburgh-z7r9jz1aavjpj | pink-martini | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-julieta-venegas-2027-denver-g5vzz_fhw9mqx | julieta-venegas | verify (applied) | 18673283 | https://seatgeek.com/julieta-venegas-tickets/denver-colorado-paramount-theatre-co-2027-03-11-8-pm/concert/18673283 | - |
| tm-julieta-venegas-2027-albuquerque-z7r9jz1aa7so8 | julieta-venegas | add (applied) | 18688794 | https://seatgeek.com/julieta-venegas-tickets/albuquerque-new-mexico-isleta-casino-resort-showroom-2027-03-12-8-pm/concert/18688794 | - |
| tm-fantasia-2027-fort-worth-vvg1yz_kbtlwh3 | fantasia | verify (applied) | 18645847 | https://seatgeek.com/fantasia-tickets/fort-worth-texas-ariat-arena-2027-03-13-8-pm/concert/18645847 | - |
| tm-grace-potter-2027-redding-z7r9jz1aaa64i | grace-potter | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-julieta-venegas-2027-tucson-1a_zk46gkdo5grh | julieta-venegas | verify (applied) | 18673359 | https://seatgeek.com/julieta-venegas-tickets/tucson-arizona-rialto-theatre-2027-03-16-8-pm/concert/18673359 | - |
| tm-julieta-venegas-2027-el-paso-vvg1yz_fnpvw9z | julieta-venegas | verify (applied) | 18673319 | https://seatgeek.com/julieta-venegas-tickets/el-paso-texas-the-plaza-theatre-performing-arts-center-2027-03-17-8-pm/concert/18673319 | - |
| tm-fonseca-2027-duluth-vvg1zz_fvaqqcc | fonseca | verify (applied) | 18688857 | https://seatgeek.com/fonseca-tickets/duluth-georgia-atlanta-coliseum-2027-03-19-9-pm/concert/18688857 | - |
| tm-julieta-venegas-2027-san-antonio-g5diz_feynzig | julieta-venegas | verify (applied) | 18674198 | https://seatgeek.com/julieta-venegas-tickets/san-antonio-texas-aztec-theatre-2027-03-19-8-pm/concert/18674198 | - |
| tm-fonseca-2027-durham-g5evz_fum0kyp | fonseca | verify (applied) | 18688855 | https://seatgeek.com/fonseca-tickets/durham-north-carolina-dpac-durham-performing-arts-center-2027-03-20-8-pm/concert/18688855 | - |
| tm-julieta-venegas-2027-houston-g5diz_f6ohj0w | julieta-venegas | verify (applied) | 18672659 | https://seatgeek.com/julieta-venegas-tickets/houston-texas-sarofim-hall-at-the-hobby-center-2027-03-20-8-pm/concert/18672659 | - |
| tm-fonseca-2027-washington-1avfz_fgkug4bc2 | fonseca | verify (applied) | 18688856 | https://seatgeek.com/fonseca-tickets/washington-district-of-columbia-the-anthem-dc-2027-03-21-7-pm/concert/18688856 | - |
| tm-julieta-venegas-2027-dallas-z7r9jz1aa7kav | julieta-venegas | verify (applied) | 18688795 | https://seatgeek.com/julieta-venegas-tickets/dallas-texas-the-bomb-factory-dallas-2027-03-21-8-pm/concert/18688795 | - |
| tm-julieta-venegas-2027-oklahoma-city-z7r9jz1aa7kfk | julieta-venegas | clear (applied) | - | - | stored URL failed: venue mismatch: 'Criterion Theater - Oklahoma City' vs 'The Criterion - OKC'; no qualifying replacement found |
| tm-fonseca-2027-reading-vv17fz_fgkubvkic | fonseca | verify (applied) | 18688860 | https://seatgeek.com/fonseca-tickets/reading-pennsylvania-santander-performing-arts-center-1-2027-03-24-8-pm/concert/18688860 | - |
| tm-fonseca-2027-new-york-g5dyz_fjroefm | fonseca | verify (applied) | 18688859 | https://seatgeek.com/fonseca-tickets/new-york-new-york-radio-city-music-hall-2027-03-25-8-pm/concert/18688859 | - |
| tm-julieta-venegas-2027-austin-z7r9jz1aa7kfe | julieta-venegas | verify (applied) | 18688793 | https://seatgeek.com/julieta-venegas-tickets/austin-texas-austin-city-limits-live-at-the-moody-theater-2027-03-26-8-pm/concert/18688793 | - |
| tm-vnv-nation-2027-denver-z7r9jz1a7jv8m | vnv-nation | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-vnv-nation-2027-st-paul-z7r9jz1a7jzvu | vnv-nation | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-fonseca-2027-san-antonio-g5diz_fwwalvd | fonseca | verify (applied) | 18688858 | https://seatgeek.com/fonseca-tickets/san-antonio-texas-aztec-theatre-2027-03-31-8-pm/concert/18688858 | - |
| tm-cody-johnson-2027-charlottesville-vv1avzk4ygkdfzn-t | cody-johnson | verify (applied) | 18867776 | https://seatgeek.com/cody-johnson-tickets/charlottesville-virginia-john-paul-jones-arena-2027-04-02-7-pm/concert/18867776 | - |
| tm-fonseca-2027-grand-prairie-z7r9jz1aa74q_ | fonseca | verify (applied) | 18692034 | https://seatgeek.com/fonseca-tickets/grand-prairie-texas-texas-trust-cu-theatre-2027-04-02-8-pm/concert/18692034 | - |
| tm-fonseca-2027-oklahoma-city-z7r9jz1aa7ffa | fonseca | clear (applied) | - | - | stored URL failed: venue mismatch: 'Criterion Theater - Oklahoma City' vs 'The Criterion - OKC'; no qualifying replacement found |
| tm-warren-zeiders-2027-catoosa-z7r9jz1aa7fa8 | warren-zeiders | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-mat-kearney-2027-charlottesville-z7r9jz1aaa-pv | mat-kearney | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-gavin-adcock-2027-university-z7r9jz1a7-y8- | gavin-adcock | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-fonseca-2027-miami-vvg1vz_fse-9ok | fonseca | verify (applied) | 18688868 | https://seatgeek.com/fonseca-tickets/miami-florida-kaseya-center-2027-04-10-8-pm/concert/18688868 | - |
| tm-fonseca-2027-orlando-1aefz_fgkush0fe | fonseca | verify (applied) | 18688871 | https://seatgeek.com/fonseca-tickets/orlando-florida-kia-center-2027-04-11-8-pm/concert/18688871 | - |
| tm-foy-vance-2027-cincinnati-z7r9jz1a7-k1v | foy-vance | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-hazlett-2027-nashville-z7r9jz1a7p0ay | hazlett | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-yuri-2027-san-jose-g5vyz_8rmvl2x | yuri | verify (applied) | 18507208 | https://seatgeek.com/yuri-tickets/san-jose-california-sap-center-at-san-jose-2027-04-15-8-pm/concert/18507208 | - |
| tm-fonseca-2027-inglewood-vvg1iz_fdn7_n7 | fonseca | verify (applied) | 18688872 | https://seatgeek.com/fonseca-tickets/inglewood-california-youtube-theater-2027-04-16-8-pm/concert/18688872 | - |
| tm-fonseca-2027-highland-z7r9jz1aa74q4 | fonseca | add (applied) | 18692038 | https://seatgeek.com/fonseca-tickets/highland-california-yaamava-theater-at-yaamava-resort-and-casino-2027-04-18-8-pm/concert/18692038 | - |
| tm-yuri-2027-san-diego-vvg1iz_8yfewn5 | yuri | verify (applied) | 18507877 | https://seatgeek.com/yuri-tickets/san-diego-california-the-rady-shell-at-jacobs-park-2027-04-18-8-pm/concert/18507877 | - |
| tm-teddy-swims-2027-greenwich-z7r9jz1aav0v4 | teddy-swims | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-fonseca-2027-san-jose-g5vyz_fv-6dki | fonseca | verify (applied) | 18688876 | https://seatgeek.com/fonseca-tickets/san-jose-california-san-jose-civic-2027-04-21-8-pm/concert/18688876 | - |
| tm-teddy-swims-2027-greenwich-z7r9jz1aav0vp | teddy-swims | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-lola-young-2027-st-paul-z7r9jz1aaebve | lola-young | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-yuri-2027-ontario-vv170z_8gkdfgunc | yuri | verify (applied) | 18507366 | https://seatgeek.com/yuri-tickets/ontario-california-toyota-arena-ontario-2027-04-23-8-pm/concert/18507366 | - |
| tm-yuri-2027-glendale-1av0z_8gkby51ny | yuri | verify (applied) | 18507217 | https://seatgeek.com/yuri-tickets/glendale-arizona-desert-diamond-arena-2027-04-24-8-pm/concert/18507217 | - |
| tm-yuri-2027-el-paso-vvg1yz_8bft9nm | yuri | verify (applied) | 18507236 | https://seatgeek.com/yuri-tickets/el-paso-texas-don-haskins-center-2027-04-25-8-pm/concert/18507236 | - |
| tm-the-psychedelic-furs-2027-huntington-k7vgf_3n_asme | the-psychedelic-furs | clear (applied) | - | - | stored URL failed: venue mismatch: 'The Paramount in concert with Northwell' vs 'The Paramount - Huntington'; no qualifying replacement found |
| tm-cody-johnson-2027-evansville-vv1aazk4ngkdekbkk | cody-johnson | verify (applied) | 18868496 | https://seatgeek.com/cody-johnson-tickets/evansville-indiana-ford-center-in-2027-04-30-7-pm/concert/18868496 | - |
| tm-the-warning-2027-oklahoma-city-z7r9jz1aavtgp | the-warning | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-tori-kelly-2027-minneapolis-z7r9jz1aaa4uk | tori-kelly | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-yuri-2027-rosemont-vv1a7zkfkgkebchia | yuri | verify (applied) | 18507454 | https://seatgeek.com/yuri-tickets/rosemont-illinois-rosemont-theatre-2027-05-01-8-pm/concert/18507454 | - |
| tm-warren-zeiders-2027-charlotte-z7r9jz1aaeb7u | warren-zeiders | clear (applied) | - | - | stored URL failed: event instants differ by -4.0h (tolerance ±3h) — likely a different night; stored URL failed: venue mismatch: 'Coyote Joes' vs 'Coyote Joe's - Charlotte'; no qualifying replacement found |
| tm-meshuggah-2027-oklahoma-city-z7r9jz1aa7izs | meshuggah | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-mei-semones-2027-denver-z7r9jz1aae37y | mei-semones | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-two-friends-2027-indianapolis-vv1aazk40gkd83bu9 | two-friends | verify (applied) | 18756186 | https://seatgeek.com/two-friends-tickets/indianapolis-indiana-everwise-amphitheater-at-white-river-state-park-2027-05-06-7-pm/concert/18756186 | - |
| tm-hazlett-2027-east-cleveland-z7r9jz1a7pe8a | hazlett | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-yuri-2027-fairfax-1avfz_8gksqrgxk | yuri | verify (applied) | 18507332 | https://seatgeek.com/yuri-tickets/fairfax-virginia-eaglebank-arena-2027-05-08-8-pm/concert/18507332 | - |
| tm-yuri-2027-newark-vv17fz_8gkbyf1ne | yuri | verify (applied) | 18507223 | https://seatgeek.com/yuri-tickets/newark-new-jersey-prudential-center-2027-05-09-8-pm/concert/18507223 | - |
| tm-two-door-cinema-club-2027-st-paul-z7r9jz1aa7p8o | two-door-cinema-club | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-too-many-zooz-2027-san-francisco-rz7hnez1afgsv7 | too-many-zooz | verify (applied) | 18883643 | https://seatgeek.com/too-many-zooz-tickets/san-francisco-california-the-independent-2027-05-09-8-pm/concert/18883643 | - |
| tm-meshuggah-2027-greensboro-g5evz_4knt1ei | meshuggah | clear (applied) | - | - | stored URL failed: venue mismatch: 'Greensboro Complex' vs 'Special Events Center At Greensboro Coliseum Complex'; no qualifying replacement found |
| tm-jon-pardi-2027-loveland-z7r9jz1aazeb3 | jon-pardi | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-jesse-joy-2027-miami-vvg1vz_4tlc1eo | jesse-joy | verify (applied) | 18740959 | https://seatgeek.com/jesse-joy-tickets/miami-florida-james-l-knight-center-2027-05-14-8-pm/concert/18740959 | - |
| tm-lizzy-mcalpine-2027-oklahoma-city-z7r9jz1aaea-p | lizzy-mcalpine | clear (applied) | - | - | stored URL failed: venue mismatch: 'Thelma Gaylord Performing Arts Theatre' vs 'Thelma Gaylord PAT At Civic Center Music Hall'; no qualifying replacement found |
| tm-dylan-gossett-2027-oklahoma-city-z7r9jz1aae4ba | dylan-gossett | clear (applied) | - | - | stored URL failed: venue mismatch: 'Criterion Theater - Oklahoma City' vs 'The Criterion - OKC'; no qualifying replacement found |
| tm-enjambre-2027-los-angeles-vv170z_4gkwak7c1 | enjambre | verify (applied) | 18734169 | https://seatgeek.com/enjambre-tickets/los-angeles-california-orpheum-theatre-los-angeles-2027-05-20-8-30-pm/concert/18734169 | - |
| tm-zach-bryan-2027-nashville-z7r9jz1aa7k17 | zach-bryan | conflict | - | - | ambiguous: 2 qualifying SeatGeek events in the window |
| tm-enjambre-2027-san-diego-vvg1iz_4jkc3_t | enjambre | verify (applied) | 18734100 | https://seatgeek.com/enjambre-tickets/san-diego-california-soma-san-diego-2027-05-22-8-pm/concert/18734100 | - |
| tm-enjambre-2027-el-paso-vvg1yz_4wzbkqb | enjambre | verify (applied) | 18734235 | https://seatgeek.com/enjambre-tickets/el-paso-texas-the-plaza-theatre-performing-arts-center-2027-05-24-8-pm/concert/18734235 | - |
| tm-enjambre-2027-houston-g5diz_4ului1i | enjambre | verify (applied) | 18734719 | https://seatgeek.com/enjambre-tickets/houston-texas-white-oak-music-hall-downstairs-2027-05-27-7-pm/concert/18734719 | - |
| tm-jesse-joy-2027-new-york-k7vgf_p2reggh | jesse-joy | verify (applied) | 18741196 | https://seatgeek.com/jesse-joy-tickets/new-york-new-york-united-palace-theatre-2027-05-30-7-pm/concert/18741196 | - |
| tm-enjambre-2027-mcallen-g5diz_4ye4cd7 | enjambre | verify (applied) | 18734731 | https://seatgeek.com/enjambre-tickets/mcallen-texas-mcallen-performing-arts-center-2027-05-31-8-pm/concert/18734731 | - |
| tm-the-airborne-toxic-event-2027-englewood-z7r9jz1aazgov | the-airborne-toxic-event | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-kings-of-leon-2027-hamburg-z698xzc2z1kjifpz9 | kings-of-leon | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-oasis-2027-munich-z698xzc2z16vca8yqu | oasis | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-oasis-2027-munich-z698xzc2z16ezoffov | oasis | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-kenny-chesney-2027-nashville-z7r9jz1aavsaa | kenny-chesney | conflict | - | - | ambiguous: 2 qualifying SeatGeek events in the window |
| tm-oasis-2027-munich-z698xzc2z16v7f7_4g | oasis | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-noah-kahan-2027-sevilla-z698xz2qz16v3duzrf | noah-kahan | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-oasis-2027-barcelona-z698xz2qz1kosq3xa | oasis | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-oasis-2027-barcelona-z698xz2qz1kvz7a4m | oasis | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-oasis-2027-amsterdam-z698xzbpz16vrdz-8b | oasis | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-mumford-sons-2027-st-john-s-z7r9jz1aaakg4 | mumford-sons | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-oasis-2027-amsterdam-z698xzbpz1kodp337 | oasis | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-fall-out-boy-2027-saint-charles-z7r9jz1aaakz9 | fall-out-boy | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-u2-2027-miami-vvg1vz_9anpvtf | u2 | verify (applied) | 18869392 | https://seatgeek.com/u2-tickets/miami-gardens-florida-hard-rock-stadium-2027-08-13-7-30-pm/concert/18869392 | - |
| tm-u2-2027-atlanta-vvg1zz_9oen-vc | u2 | verify (applied) | 18869391 | https://seatgeek.com/u2-tickets/atlanta-georgia-mercedes-benz-stadium-2027-08-17-7-30-pm/concert/18869391 | - |
| tm-dermot-kennedy-2027-tampa-vvg1vz_6l1oil8 | dermot-kennedy | verify (applied) | 18147758 | https://seatgeek.com/dermot-kennedy-tickets/tampa-florida-yuengling-center-2027-08-24-8-pm/concert/18147758 | - |
| tm-u2-2027-east-rutherford-k7vgf_9kczqx4 | u2 | verify (applied) | 18869393 | https://seatgeek.com/u2-tickets/east-rutherford-new-jersey-metlife-stadium-2027-08-26-7-30-pm/concert/18869393 | - |
| tm-dermot-kennedy-2027-atlanta-vvg1zz_6r-fif6 | dermot-kennedy | verify (applied) | 18147759 | https://seatgeek.com/dermot-kennedy-tickets/atlanta-georgia-synovus-bank-amphitheatre-at-chastain-park-2027-08-27-7-30-pm/concert/18147759 | - |
| tm-the-doobie-brothers-2027-las-vegas-1a9zk49gkdwpia9 | the-doobie-brothers | verify (applied) | 18723367 | https://seatgeek.com/the-doobie-brothers-tickets/las-vegas-nevada-fontainebleau-at-liv-las-vegas-2027-08-27-8-pm/concert/18723367 | - |
| tm-u2-2027-east-rutherford-k7vgf_9lrnhen | u2 | verify (applied) | 18869394 | https://seatgeek.com/u2-tickets/east-rutherford-new-jersey-metlife-stadium-2027-08-28-7-30-pm/concert/18869394 | - |
| tm-the-red-clay-strays-2027-englewood-z7r9jz1aaef4s | the-red-clay-strays | none | - | - | no qualifying SeatGeek listing (may not be listed) |
| tm-the-doobie-brothers-2027-las-vegas-1a9zk49gkdwejan | the-doobie-brothers | verify (applied) | 18723368 | https://seatgeek.com/the-doobie-brothers-tickets/las-vegas-nevada-fontainebleau-at-liv-las-vegas-2027-08-28-8-pm/concert/18723368 | - |
| tm-dermot-kennedy-2027-austin-g5diz_6nescpy | dermot-kennedy | verify (applied) | 18147764 | https://seatgeek.com/dermot-kennedy-tickets/austin-texas-moody-amphitheater-2027-08-31-7-pm/concert/18147764 | - |
| tm-dermot-kennedy-2027-irving-vvg1yz_6j3sk_v | dermot-kennedy | verify (applied) | 18147765 | https://seatgeek.com/dermot-kennedy-tickets/irving-texas-the-pavilion-at-toyota-music-factory-2027-09-01-7-30-pm/concert/18147765 | - |
| tm-the-doobie-brothers-2027-las-vegas-1a9zk49gkdwtjas | the-doobie-brothers | verify (applied) | 18723374 | https://seatgeek.com/the-doobie-brothers-tickets/las-vegas-nevada-fontainebleau-at-liv-las-vegas-2027-09-01-8-pm/concert/18723374 | - |
| tm-u2-2027-chicago-vv1a7zk4vgkdpyr0o | u2 | verify (applied) | 18869395 | https://seatgeek.com/u2-tickets/chicago-illinois-soldier-field-2027-09-03-7-30-pm/concert/18869395 | - |
| tm-the-doobie-brothers-2027-las-vegas-1a9zk49gkdwljat | the-doobie-brothers | verify (applied) | 18723375 | https://seatgeek.com/the-doobie-brothers-tickets/las-vegas-nevada-fontainebleau-at-liv-las-vegas-2027-09-03-8-pm/concert/18723375 | - |
| tm-the-doobie-brothers-2027-las-vegas-1a9zk49gkdwcjkg | the-doobie-brothers | verify (applied) | 18723378 | https://seatgeek.com/the-doobie-brothers-tickets/las-vegas-nevada-fontainebleau-at-liv-las-vegas-2027-09-04-8-pm/concert/18723378 | - |
| tm-dermot-kennedy-2027-los-angeles-vv1ke8v0r6gauznui | dermot-kennedy | verify (applied) | 18147771 | https://seatgeek.com/dermot-kennedy-tickets/los-angeles-california-the-greek-theatre-los-angeles-2027-09-07-7-30-pm/concert/18147771 | - |
| tm-dermot-kennedy-2027-phoenix-1kk8v0r_gac5gqt | dermot-kennedy | verify (applied) | 18147772 | https://seatgeek.com/dermot-kennedy-tickets/phoenix-arizona-arizona-financial-theatre-2027-09-08-7-30-pm/concert/18147772 | - |
| tm-dermot-kennedy-2027-san-diego-vvg1iz_63vng7e | dermot-kennedy | verify (applied) | 18147776 | https://seatgeek.com/dermot-kennedy-tickets/san-diego-california-cal-coast-credit-union-open-air-theatre-at-sdsu-2027-09-10-8-pm/concert/18147776 | - |
| tm-dermot-kennedy-2027-san-francisco-g5vyz_6xupdzq | dermot-kennedy | verify (applied) | 18147777 | https://seatgeek.com/dermot-kennedy-tickets/san-francisco-california-bill-graham-civic-auditorium-2027-09-12-7-30-pm/concert/18147777 | - |
| tm-u2-2027-foxborough-vv1avzk4wgkew2yy8 | u2 | verify (applied) | 18869396 | https://seatgeek.com/u2-tickets/foxborough-massachusetts-gillette-stadium-2027-09-14-7-30-pm/concert/18869396 | - |
| tm-dermot-kennedy-2027-portland-vvg1hz_61kvuk5 | dermot-kennedy | verify (applied) | 18147781 | https://seatgeek.com/dermot-kennedy-tickets/portland-oregon-moda-center-2027-09-14-7-30-pm/concert/18147781 | - |
| tm-dermot-kennedy-2027-vancouver-1aozkosgkedfaj7 | dermot-kennedy | verify (applied) | 18147783 | https://seatgeek.com/dermot-kennedy-tickets/vancouver-canada-rogers-arena-2027-09-16-7-30-pm/concert/18147783 | - |
| tm-dermot-kennedy-2027-seattle-vvg1hz_6xvw_39 | dermot-kennedy | verify (applied) | 18147780 | https://seatgeek.com/dermot-kennedy-tickets/seattle-washington-paramount-theatre-wa-2027-09-17-7-30-pm/concert/18147780 | - |
| tm-u2-2027-las-vegas-1avjz_9omopzd8fe | u2 | verify (applied) | 18869405 | https://seatgeek.com/u2-tickets/las-vegas-nevada-allegiant-stadium-2027-10-09-7-30-pm/concert/18869405 | - |
| tm-u2-2027-santa-clara-g5vyz_9cslwoq | u2 | verify (applied) | 18869406 | https://seatgeek.com/u2-tickets/santa-clara-california-levi-s-stadium-2027-10-15-7-30-pm/concert/18869406 | - |
| tm-u2-2027-vancouver-1aozk4vgkdpqxj1 | u2 | verify (applied) | 18869411 | https://seatgeek.com/u2-tickets/vancouver-canada-bc-place-stadium-2027-10-18-7-30-pm/concert/18869411 | - |
| tm-mat-kearney-2027-madison-vv1a6zk48gkehsz0t | mat-kearney | clear (applied) | - | - | stored URL failed: venue mismatch: 'Orpheum Theater' vs 'Orpheum Theatre - Madison'; no qualifying replacement found |
| tm-barry-manilow-2027-las-vegas-17ayvxg62dw5kgq | barry-manilow | verify (applied) | 17637107 | https://seatgeek.com/barry-manilow-tickets/las-vegas-nevada-westgate-las-vegas-resort-casino-2027-02-18-7-pm/concert/17637107 | - |
| tm-phoebe-bridgers-2027-spokane-z7r9jz1aaa8z4 | phoebe-bridgers | verify (applied) | 18760656 | https://seatgeek.com/phoebe-bridgers-tickets/spokane-washington-numerica-veterans-arena-2027-02-18-7-30-pm/concert/18760656 | - |
| tm-yuridia-2027-las-vegas-1ayzkfngkdql5vb | yuridia | verify (applied) | 18570391 | https://seatgeek.com/yuridia-tickets/las-vegas-nevada-ph-live-at-planet-hollywood-2027-02-18-8-pm/concert/18570391 | - |
| tm-metallica-2027-las-vegas-1a9zko-gke0ywtn | metallica | verify (applied) | 18108446 | https://seatgeek.com/metallica-tickets/las-vegas-nevada-sphere-2027-02-18-8-30-pm/concert/18108446 | - |
| tm-alan-walker-2027-toronto-1avzz_3gkilbmgn | alan-walker | verify (applied) | 18591553 | https://seatgeek.com/alan-walker-tickets/toronto-canada-history-2027-02-19-6-pm/concert/18591553 | - |
| tm-breaking-benjamin-2027-fort-wayne-vv1aazk4pgkde48xz | breaking-benjamin | verify (applied) | 18742688 | https://seatgeek.com/breaking-benjamin-tickets/fort-wayne-indiana-allen-county-war-memorial-coliseum-2027-02-19-6-30-pm/concert/18742688 | - |
| tm-olivia-rodrigo-2027-brooklyn-1adzz_agkvwvwpx | olivia-rodrigo | verify (applied) | 18224685 | https://seatgeek.com/olivia-rodrigo-tickets/brooklyn-new-york-barclays-center-2027-02-19-7-pm/concert/18224685 | - |
| tm-tobymac-2027-fairfax-1a4zkf_gkd7dmjf | tobymac | verify (applied) | 18542848 | https://seatgeek.com/tobymac-tickets/fairfax-virginia-eaglebank-arena-2027-02-19-7-pm/concert/18542848 | - |
| tm-greta-van-fleet-2027-louisville-1avbz_kgkbymb5h | greta-van-fleet | verify (applied) | 18641962 | https://seatgeek.com/greta-van-fleet-tickets/louisville-kentucky-kfc-yum-center-2027-02-19-7-pm/concert/18641962 | - |
| tm-the-lemonheads-2027-orlando-rz7hnez1afgkf0 | the-lemonheads | verify (applied) | 18595318 | https://seatgeek.com/the-lemonheads-tickets/orlando-florida-the-abbey-orlando-2027-02-19-7-pm/concert/18595318 | - |
| tm-dropkick-murphys-2027-winnipeg-1aozkfugkewfq6x | dropkick-murphys | verify (applied) | 18633545 | https://seatgeek.com/dropkick-murphys-tickets/winnipeg-canada-burton-cummings-theatre-2027-02-19-7-pm/concert/18633545 | - |
| tm-hans-zimmer-2027-belmont-park-1adzz_3gkmrvuzw | hans-zimmer | verify (applied) | 18601921 | https://seatgeek.com/hans-zimmer-tickets/elmont-new-york-ubs-arena-2027-02-19-7-30-pm/concert/18601921 | - |
| tm-gary-allan-2027-greensboro-g5evz_89x5mox | gary-allan | verify (applied) | 18449332 | https://seatgeek.com/gary-allan-tickets/greensboro-north-carolina-steven-tanger-center-for-the-performing-arts-2027-02-19-7-30-pm/concert/18449332 | - |
| tm-gracie-abrams-2027-toronto-177zv0g65ic_clu | gracie-abrams | verify (applied) | 18270552 | https://seatgeek.com/gracie-abrams-tickets/toronto-canada-scotiabank-arena-2027-02-19-8-pm/concert/18270552 | - |
| tm-dylan-scott-2027-omaha-1aezz_3gknwydtt | dylan-scott | verify (applied) | 18601532 | https://seatgeek.com/dylan-scott-tickets/omaha-nebraska-steelhouse-omaha-2027-02-19-7-pm/concert/18601532 | - |
| tm-backstreet-boys-2027-toronto-1avzz_kgkz7luql | backstreet-boys | verify (applied) | 18642040 | https://seatgeek.com/backstreet-boys-tickets/toronto-canada-rogers-centre-2027-02-19-8-pm/concert/18642040 | - |
| tm-cody-johnson-2027-austin-g5diz_43sxhzn | cody-johnson | verify (applied) | 18710054 | https://seatgeek.com/cody-johnson-tickets/austin-texas-moody-center-atx-2027-02-19-7-pm/concert/18710054 | - |
| tm-meshuggah-2027-minneapolis-vv1akzk44gkdfvhxa | meshuggah | verify (applied) | 18724640 | https://seatgeek.com/meshuggah-tickets/minneapolis-minnesota-the-armory-minneapolis-2027-02-19-7-pm/concert/18724640 | - |
| tm-mico-2027-carrboro-z7r9jz1aa73ap | mico | verify (applied) | 18844951 | https://seatgeek.com/mico-tickets/carrboro-north-carolina-cat-s-cradle-carrboro-2027-02-19-8-pm/concert/18844951 | - |
| tm-polyphia-2027-salt-lake-city-g5vzz_ojsblfw | polyphia | verify (applied) | 18312320 | https://seatgeek.com/polyphia-tickets/salt-lake-city-utah-the-depot-salt-lake-city-2027-02-19-7-30-pm/concert/18312320 | - |
| tm-needtobreathe-2027-waukee-1ae7z_3gktpcjjf | needtobreathe | verify (applied) | 18621527 | https://seatgeek.com/needtobreathe-tickets/waukee-iowa-vibrant-music-hall-2027-02-19-7-30-pm/concert/18621527 | - |
| tm-fantasia-2027-new-orleans-g5viz_k6css2k | fantasia | verify (applied) | 18629243 | https://seatgeek.com/fantasia-tickets/new-orleans-louisiana-smoothie-king-center-2027-02-19-8-pm/concert/18629243 | - |
| tm-chelsea-cutler-2027-chicago-vv178z_kgks8xdpl | chelsea-cutler | verify (applied) | 18639192 | https://seatgeek.com/chelsea-cutler-tickets/chicago-illinois-the-salt-shed-indoors-2027-02-19-8-pm/concert/18639192 | - |
| tm-blue-october-2027-sacramento-g5vyz_1kgjhjj | blue-october | verify (applied) | 18261216 | https://seatgeek.com/blue-october-tickets/sacramento-channel-24-sacramento-2027-02-19-8-pm/concert/18261216 | - |
| tm-sylvan-esso-2027-seattle-vvg1hz_g92don0 | sylvan-esso | verify (applied) | 18299159 | https://seatgeek.com/sylvan-esso-tickets/seattle-washington-paramount-theatre-wa-2027-02-19-7-pm/concert/18299159 | - |
| tm-karan-aujla-2026-los-angeles-g5eyz_3lgqzvb | karan-aujla | verify (applied) | 18592285 | https://seatgeek.com/karan-aujla-tickets/los-angeles-california-crypto-com-arena-2027-02-19-8-pm/concert/18592285 | - |
| tm-barry-manilow-2027-las-vegas-17ayvxg62dw5ugn | barry-manilow | verify (applied) | 17637109 | https://seatgeek.com/barry-manilow-tickets/las-vegas-nevada-westgate-las-vegas-resort-casino-2027-02-19-8-pm/concert/17637109 | - |
| tm-marc-anthony-2027-las-vegas-1avjz_3gkmcglvg | marc-anthony | verify (applied) | 18608821 | https://seatgeek.com/marc-anthony-tickets/las-vegas-nevada-fontainebleau-at-liv-las-vegas-2027-02-19-9-pm/concert/18608821 | - |
| tm-olivia-rodrigo-2027-brooklyn-1adzz_agkvwdwpi | olivia-rodrigo | verify (applied) | 18224992 | https://seatgeek.com/olivia-rodrigo-tickets/brooklyn-new-york-barclays-center-2027-02-20-7-pm/concert/18224992 | - |
| tm-tobymac-2027-fairfax-1a4zkf_gkdgvwvn | tobymac | verify (applied) | 18542849 | https://seatgeek.com/tobymac-tickets/fairfax-virginia-eaglebank-arena-2027-02-20-7-pm/concert/18542849 | - |
| tm-daughtry-2027-rockford-16e7z_kkfg7v38v | daughtry | verify (applied) | 18632923 | https://seatgeek.com/daughtry-tickets/rockford-illinois-hard-rock-live-rockford-2027-02-20-7-pm/concert/18632923 | - |
| tm-greta-van-fleet-2027-pittsburgh-1avbz_kgkmosrsz | greta-van-fleet | verify (applied) | 18641964 | https://seatgeek.com/greta-van-fleet-tickets/pittsburgh-pennsylvania-ppg-paints-arena-2027-02-20-7-pm/concert/18641964 | - |
| tm-the-lemonheads-2027-atlanta-vvg1zz_3rf_-sk | the-lemonheads | unverify (applied) | - | - | stored URL failed: SeatGeek /events/18593800 returned HTTP 404 (listing confirmed gone); previously verified record no longer matches |
| tm-nickelback-2027-saint-louis-vv1akzk4kgkdiwpu8 | nickelback | verify (applied) | 18664583 | https://seatgeek.com/nickelback-tickets/saint-louis-missouri-enterprise-center-2027-02-20-6-30-pm/concert/18664583 | - |
| tm-gary-allan-2027-spartanburg-g5evz_8fssjkd | gary-allan | verify (applied) | 18446298 | https://seatgeek.com/gary-allan-tickets/spartanburg-south-carolina-spartanburg-memorial-auditorium-2027-02-20-7-30-pm/concert/18446298 | - |
| tm-breaking-benjamin-2027-evansville-vv1aazk49gkengkxe | breaking-benjamin | verify (applied) | 18742693 | https://seatgeek.com/breaking-benjamin-tickets/evansville-indiana-ford-center-in-2027-02-20-6-30-pm/concert/18742693 | - |
| tm-needtobreathe-2027-minneapolis-vv1akzkfwgkdmqcn1 | needtobreathe | verify (applied) | 18621530 | https://seatgeek.com/needtobreathe-tickets/minneapolis-minnesota-the-armory-minneapolis-2027-02-20-7-pm/concert/18621530 | - |
| tm-valley-2027-calgary-1av7z_3gkb3cpp6 | valley | verify (applied) | 18605986 | https://seatgeek.com/valley-tickets/calgary-canada-the-palace-theatre-calgary-2027-02-20-6-pm/concert/18605986 | - |
| tm-mico-2027-charlotte-g5evz_fqqay6k | mico | verify (applied) | 18667445 | https://seatgeek.com/mico-tickets/charlotte-north-carolina-the-underground-at-the-fillmore-charlotte-2027-02-20-8-pm/concert/18667445 | - |
| tm-backstreet-boys-2027-toronto-1avzz_kgkz7ouqm | backstreet-boys | verify (applied) | 18642042 | https://seatgeek.com/backstreet-boys-tickets/toronto-canada-rogers-centre-2027-02-20-8-pm/concert/18642042 | - |
| tm-cody-johnson-2027-austin-g5diz_46xjfxh | cody-johnson | verify (applied) | 18701505 | https://seatgeek.com/cody-johnson-tickets/austin-texas-moody-center-atx-2027-02-20-7-pm/concert/18701505 | - |
| tm-polyphia-2027-denver-g5vzz_oe6fcei | polyphia | verify (applied) | 18312321 | https://seatgeek.com/polyphia-tickets/denver-colorado-fillmore-auditorium-denver-2027-02-20-7-30-pm/concert/18312321 | - |
| tm-dylan-scott-2027-park-city-vv17bz_3gkmnbnzl | dylan-scott | verify (applied) | 18600816 | https://seatgeek.com/dylan-scott-tickets/park-city-kansas-heartland-credit-union-arena-2027-02-20-7-30-pm/concert/18600816 | - |
| tm-billy-strings-2027-nashville-g5viz_on5a9pr | billy-strings | verify (applied) | 18540094 | https://seatgeek.com/billy-strings-tickets/nashville-tennessee-bridgestone-arena-2027-02-20-7-30-pm/concert/18540094 | - |
| tm-phoebe-bridgers-2027-edmonton-1aozk4jgkd7ky7- | phoebe-bridgers | verify (applied) | 18760618 | https://seatgeek.com/phoebe-bridgers-tickets/edmonton-canada-rogers-place-2027-02-20-7-30-pm/concert/18760618 | - |
| tm-stella-lefty-2027-chicago-vv1a7zkf3ovc9zec5 | stella-lefty | verify (applied) | 18527904 | https://seatgeek.com/stella-lefty-tickets/chicago-illinois-byline-bank-aragon-ballroom-2027-02-20-8-pm/concert/18527904 | - |
| tm-fantasia-2027-biloxi-g5viz_kxokyjj | fantasia | verify (applied) | 18629249 | https://seatgeek.com/fantasia-tickets/biloxi-mississippi-mississippi-coast-coliseum-2027-02-20-8-pm/concert/18629249 | - |
| tm-los-tucanes-de-tijuana-2027-rosemont-vv1a7zkffgkdqp4jc | los-tucanes-de-tijuana | verify (applied) | 18472484 | https://seatgeek.com/los-tucanes-de-tijuana-tickets/rosemont-illinois-rosemont-theatre-2027-02-20-8-pm/concert/18472484 | - |
| tm-intocable-2027-chicago-vv178z_pgkrpyrnn | intocable | verify (applied) | 18780707 | https://seatgeek.com/intocable-tickets/chicago-illinois-credit-union-1-arena-at-uic-2027-02-20-8-pm/concert/18780707 | - |
| tm-barry-manilow-2027-las-vegas-17ayvxg62dwupgi | barry-manilow | verify (applied) | 17637108 | https://seatgeek.com/barry-manilow-tickets/las-vegas-nevada-westgate-las-vegas-resort-casino-2027-02-20-7-pm/concert/17637108 | - |
| tm-blue-october-2027-sacramento-g5vyz_1kvkgjw | blue-october | verify (applied) | 18239942 | https://seatgeek.com/blue-october-tickets/sacramento-channel-24-sacramento-2027-02-20-8-pm/concert/18239942 | - |
| tm-yuridia-2027-inglewood-vvg1iz_3kmopkh | yuridia | verify (applied) | 18570397 | https://seatgeek.com/yuridia-tickets/inglewood-california-youtube-theater-2027-02-20-8-pm/concert/18570397 | - |
| tm-los-tigres-del-norte-2027-san-jose-g5vyz_k6cidvv | los-tigres-del-norte | verify (applied) | 18612557 | https://seatgeek.com/los-tigres-del-norte-tickets/san-jose-california-sap-center-at-san-jose-2027-02-20-8-pm/concert/18612557 | - |
| tm-metallica-2027-las-vegas-1a9zko-gkepzr6g | metallica | verify (applied) | 18108448 | https://seatgeek.com/metallica-tickets/las-vegas-nevada-sphere-2027-02-20-8-30-pm/concert/18108448 | - |
| tm-marc-anthony-2027-las-vegas-1avjz_3gkmcmlvw | marc-anthony | verify (applied) | 18608827 | https://seatgeek.com/marc-anthony-tickets/las-vegas-nevada-fontainebleau-at-liv-las-vegas-2027-02-20-9-pm/concert/18608827 | - |
| tm-leon-bridges-2027-honolulu-vvg1iz_4bdasgg | leon-bridges | unverify (applied) | - | - | stored URL failed: venue mismatch: 'Tom Moffatt Waikiki Shell' vs 'Neal S. Blaisdell Center - Waikiki Shell'; previously verified record no longer matches |
| tm-alan-walker-2027-ottawa-16d7z_3qeg7dn9t | alan-walker | verify (applied) | 18591884 | https://seatgeek.com/alan-walker-tickets/ottawa-canada-history-ottawa-2027-02-21-6-30-pm/concert/18591884 | - |
| tm-daughtry-2027-gary-vv1aazkfygkesuefr | daughtry | verify (applied) | 18632924 | https://seatgeek.com/daughtry-tickets/gary-indiana-hard-rock-live-northern-indiana-2027-02-21-6-pm/concert/18632924 | - |
| tm-hans-zimmer-2027-newark-vv1aezkfygkepjhre | hans-zimmer | verify (applied) | 18601919 | https://seatgeek.com/hans-zimmer-tickets/newark-new-jersey-prudential-center-2027-02-21-7-30-pm/concert/18601919 | - |
| tm-nickelback-2027-nashville-g5viz_frya27y | nickelback | verify (applied) | 18664585 | https://seatgeek.com/nickelback-tickets/nashville-tennessee-bridgestone-arena-2027-02-21-6-30-pm/concert/18664585 | - |
| tm-don-omar-2027-montreal-17g8v0g6ucxtixy | don-omar | verify (applied) | 18325136 | https://seatgeek.com/don-omar-tickets/montreal-canada-centre-bell-2027-02-21-8-pm/concert/18325136 | - |
| tm-needtobreathe-2027-duluth-vv1kbz_kekg7rpco | needtobreathe | verify (applied) | 18621526 | https://seatgeek.com/needtobreathe-tickets/duluth-minnesota-decc-symphony-hall-2027-02-21-7-pm/concert/18621526 | - |
| tm-mico-2027-charleston-g5evz_fxr2vbf | mico | verify (applied) | 18665962 | https://seatgeek.com/mico-tickets/charleston-south-carolina-charleston-music-hall-2027-02-21-8-pm/concert/18665962 | - |
| tm-backstreet-boys-2027-toronto-1avzz_kgkz7owqt | backstreet-boys | verify (applied) | 18652782 | https://seatgeek.com/backstreet-boys-tickets/toronto-canada-rogers-centre-2027-02-21-8-pm/concert/18652782 | - |
| tm-the-neighbourhood-2027-houston-z7r9jz1aa7ypb | the-neighbourhood | verify (applied) | 18726903 | https://seatgeek.com/the-neighbourhood-tickets/houston-texas-toyota-center-2027-03-06-7-pm/concert/18726903 | - |
| tm-hannah-harper-2027-danville-vv1a8vpqoga2gqoh | hannah-harper | verify (applied) | 18757846 | https://seatgeek.com/hannah-harper-tickets/danville-virginia-the-pantheon-at-caesars-virginia-2027-03-06-8-pm/concert/18757846 | - |
| tm-pink-martini-2027-colorado-springs-z7r9jz1a7joxz | pink-martini | verify (applied) | 18500192 | https://seatgeek.com/pink-martini-tickets/colorado-springs-colorado-pikes-peak-center-2027-03-06-7-30-pm/concert/18500192 | - |
| tm-blue-october-2027-denver-z7r9jz1a70_-g | blue-october | verify (applied) | 18262264 | https://seatgeek.com/blue-october-tickets/denver-colorado-mission-ballroom-2027-03-06-8-pm/concert/18262264 | - |
| tm-dylan-scott-2027-wenatchee-z7r9jz1aavs7z | dylan-scott | verify (applied) | 18603381 | https://seatgeek.com/dylan-scott-tickets/wenatchee-washington-town-toyota-center-2027-03-06-7-30-pm/concert/18603381 | - |
| tm-sylvan-esso-2027-denver-z7r9jz1a7pj-s | sylvan-esso | verify (applied) | 18675732 | https://seatgeek.com/sylvan-esso-tickets/denver-colorado-ogden-theatre-2027-03-06-9-pm/concert/18675732 | - |
| tm-dropkick-murphys-2027-brooklyn-k7vgf_kictnjm | dropkick-murphys | verify (applied) | 18633567 | https://seatgeek.com/dropkick-murphys-tickets/brooklyn-new-york-brooklyn-paramount-2027-03-07-7-pm/concert/18633567 | - |
| tm-remi-wolf-2027-detroit-z7r9jz1aa7k0m | remi-wolf | verify (applied) | 18664757 | https://seatgeek.com/remi-wolf-tickets/detroit-michigan-the-masonic-temple-theatre-detroit-2027-03-07-7-pm/concert/18664757 | - |
| tm-blue-october-2027-colorado-springs-z7r9jz1a70_p7 | blue-october | verify (applied) | 18306113 | https://seatgeek.com/blue-october-tickets/colorado-springs-colorado-pikes-peak-center-2027-03-07-8-pm/concert/18306113 | - |
| tm-blondshell-2027-seattle-z7r9jz1a70ere | blondshell | verify (applied) | 18251042 | https://seatgeek.com/blondshell-tickets/seattle-washington-showbox-sodo-2027-03-07-8-pm/concert/18251042 | - |
| tm-sylvan-esso-2027-austin-z7r9jz1a7pxj7 | sylvan-esso | verify (applied) | 18299178 | https://seatgeek.com/sylvan-esso-tickets/austin-texas-austin-city-limits-live-at-the-moody-theater-2027-03-08-8-pm/concert/18299178 | - |
| tm-chelsea-cutler-2027-salt-lake-city-z7r9jz1aaefp4 | chelsea-cutler | verify (applied) | 18639209 | https://seatgeek.com/chelsea-cutler-tickets/salt-lake-city-utah-rockwell-at-the-complex-2027-03-09-7-pm/concert/18639209 | - |
| tm-grace-potter-2027-claremont-z7r9jz1aaak_w | grace-potter | verify (applied) | 18755558 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/claremont-california-bridges-auditorium-2027-03-09-7-pm/concert/18755558 | - |
| tm-mico-2027-columbus-z7r9jz1aa7_pz | mico | verify (applied) | 18702224 | https://seatgeek.com/mico-tickets/columbus-ohio-newport-music-hall-2027-03-10-7-pm/concert/18702224 | - |
| tm-travis-tritt-2027-jacksonville-z7r9jz1aaaf8p | travis-tritt | verify (applied) | 18758681 | https://seatgeek.com/travis-tritt-tickets/jacksonville-florida-florida-theatre-jacksonville-2027-03-10-7-30-pm/concert/18758681 | - |
| tm-grace-potter-2027-monterey-z7r9jz1aaa64e | grace-potter | verify (applied) | 18755559 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/monterey-california-golden-state-theatre-2027-03-10-7-30-pm/concert/18755559 | - |
| tm-the-lemonheads-2027-portland-z7r9jz1aavv7i | the-lemonheads | verify (applied) | 18595335 | https://seatgeek.com/the-lemonheads-tickets/portland-oregon-hawthorne-theatre-2027-03-10-7-pm/concert/18595335 | - |
| tm-feid-2027-toronto-1a8zk4xgkenbgje | feid | verify (applied) | 18746767 | https://seatgeek.com/feid-tickets/toronto-canada-scotiabank-arena-2027-03-11-8-pm/concert/18746767 | - |
| tm-blue-october-2027-chicago-z7r9jz1a70_-s | blue-october | verify (applied) | 18343763 | https://seatgeek.com/blue-october-tickets/chicago-illinois-riviera-theatre-chicago-2027-03-11-8-pm/concert/18343763 | - |
| tm-yuridia-2027-sugar-land-z7r9jz1aav-_t | yuridia | verify (applied) | 18570402 | https://seatgeek.com/yuridia-tickets/sugar-land-texas-smart-financial-centre-2027-03-11-8-pm/concert/18570402 | - |
| tm-the-lemonheads-2027-seattle-z7r9jz1aa79u7 | the-lemonheads | verify (applied) | 18595337 | https://seatgeek.com/the-lemonheads-tickets/seattle-washington-el-corazon-2027-03-11-7-pm/concert/18595337 | - |
| tm-dropkick-murphys-2027-boston-vv1avzkfsgkdttsc_ | dropkick-murphys | verify (applied) | 18685643 | https://seatgeek.com/dropkick-murphys-tickets/boston-massachusetts-mgm-music-hall-at-fenway-2027-03-12-7-pm/concert/18685643 | - |
| tm-cristian-castro-2027-orlando-1kfov0fzgac5wgd | cristian-castro | verify (applied) | 18091250 | https://seatgeek.com/cristian-castro-tickets/orlando-florida-addition-financial-arena-2027-03-12-8-pm/concert/18091250 | - |
| tm-morat-2027-grand-prairie-z7r9jz1a70iu_ | morat | verify (applied) | 18259792 | https://seatgeek.com/morat-tickets/grand-prairie-texas-texas-trust-cu-theatre-2027-03-12-8-pm/concert/18259792 | - |
| tm-blondshell-2027-chicago-z7r9jz1a70ubv | blondshell | verify (applied) | 18251049 | https://seatgeek.com/blondshell-tickets/chicago-illinois-vic-theatre-chicago-2027-03-12-8-pm/concert/18251049 | - |
| tm-fantasia-2027-houston-z7r9jz1aa74o6 | fantasia | verify (applied) | 18643133 | https://seatgeek.com/fantasia-tickets/houston-texas-toyota-center-2027-03-12-8-pm/concert/18643133 | - |
| tm-chelsea-cutler-2027-seattle-z7r9jz1aae_g9 | chelsea-cutler | verify (applied) | 18639214 | https://seatgeek.com/chelsea-cutler-tickets/seattle-washington-showbox-sodo-2027-03-12-7-pm/concert/18639214 | - |
| tm-boyz-ii-men-2027-las-vegas-1kayvp7mgaglg6h | boyz-ii-men | verify (applied) | 18527873 | https://seatgeek.com/boyz-ii-men-tickets/las-vegas-nevada-the-cosmopolitan-of-las-vegas-2027-03-12-8-pm/concert/18527873 | - |
| tm-mercyme-2027-chattanooga-z7r9jz1aa7_af | mercyme | verify (applied) | 18692230 | https://seatgeek.com/mercyme-tickets/chattanooga-tennessee-mckenzie-arena-2027-03-13-7-pm/concert/18692230 | - |
| tm-vnv-nation-2027-tampa-z7r9jz1a7jv8s | vnv-nation | verify (applied) | 18791107 | https://seatgeek.com/vnv-nation-tickets/tampa-florida-the-orpheum-tampa-2027-03-13-8-pm/concert/18791107 | - |
| tm-tobymac-2027-lubbock-z7r9jz1aav8o_ | tobymac | verify (applied) | 18548874 | https://seatgeek.com/tobymac-tickets/lubbock-texas-united-supermarkets-arena-2027-03-13-7-pm/concert/18548874 | - |
| tm-cristian-castro-2027-miami-vvg1vz_aphhc62 | cristian-castro | verify (applied) | 18091292 | https://seatgeek.com/cristian-castro-tickets/miami-florida-james-l-knight-center-2027-03-13-8-pm/concert/18091292 | - |
| tm-morat-2027-sugar-land-z7r9jz1a70iu- | morat | verify (applied) | 18259793 | https://seatgeek.com/morat-tickets/sugar-land-texas-smart-financial-centre-2027-03-13-8-pm/concert/18259793 | - |
| tm-zach-top-2027-thackerville-z7r9jz1aaaeap | zach-top | verify (applied) | 18592206 | https://seatgeek.com/zach-top-tickets/thackerville-oklahoma-lucas-oil-live-at-winstar-world-casino-and-resort-2027-03-13-8-pm/concert/18592206 | - |
| tm-chelsea-cutler-2027-portland-z7r9jz1aae_gb | chelsea-cutler | verify (applied) | 18639215 | https://seatgeek.com/chelsea-cutler-tickets/portland-oregon-roseland-theater-2027-03-13-7-pm/concert/18639215 | - |
| tm-boyz-ii-men-2027-las-vegas-1kayvp7mgag-4fc | boyz-ii-men | verify (applied) | 18527875 | https://seatgeek.com/boyz-ii-men-tickets/las-vegas-nevada-the-cosmopolitan-of-las-vegas-2027-03-13-8-pm/concert/18527875 | - |
| tm-dropkick-murphys-2027-boston-vv1avzkfmgketdy2c | dropkick-murphys | verify (applied) | 18685644 | https://seatgeek.com/dropkick-murphys-tickets/boston-massachusetts-mgm-music-hall-at-fenway-2027-03-14-4-pm/concert/18685644 | - |
| tm-vnv-nation-2027-atlanta-z7r9jz1a7jvoo | vnv-nation | verify (applied) | 17912521 | https://seatgeek.com/vnv-nation-tickets/atlanta-georgia-variety-playhouse-2027-03-14-8-pm/concert/17912521 | - |
| tm-death-cab-for-cutie-2027-atlanta-z7r9jz1aavufx | death-cab-for-cutie | verify (applied) | 18604670 | https://seatgeek.com/death-cab-for-cutie-tickets/atlanta-georgia-the-eastern-atlanta-2027-03-14-8-pm/concert/18604670 | - |
| tm-blondshell-2027-philadelphia-z7r9jz1a70gjs | blondshell | verify (applied) | 18251054 | https://seatgeek.com/blondshell-tickets/philadelphia-pennsylvania-union-transfer-philadelphia-2027-03-14-8-pm/concert/18251054 | - |
| tm-the-lemonheads-2027-englewood-z7r9jz1aavvvk | the-lemonheads | verify (applied) | 18595343 | https://seatgeek.com/the-lemonheads-tickets/englewood-colorado-gothic-theatre-2027-03-14-8-30-pm/concert/18595343 | - |
| tm-death-cab-for-cutie-2027-atlanta-z7r9jz1aavuf- | death-cab-for-cutie | verify (applied) | 18604671 | https://seatgeek.com/death-cab-for-cutie-tickets/atlanta-georgia-the-eastern-atlanta-2027-03-15-8-pm/concert/18604671 | - |
| tm-rod-stewart-2027-saint-augustine-z7r9jz1aavybs | rod-stewart | verify (applied) | 18603490 | https://seatgeek.com/rod-stewart-tickets/saint-augustine-florida-st-augustine-amphitheatre-2027-03-16-7-30-pm/concert/18603490 | - |
| tm-the-lemonheads-2027-omaha-z7r9jz1aavv7w | the-lemonheads | verify (applied) | 18595344 | https://seatgeek.com/the-lemonheads-tickets/omaha-nebraska-the-waiting-room-omaha-2027-03-16-7-pm/concert/18595344 | - |
| tm-grace-potter-2027-boise-z7r9jz1aaak_s | grace-potter | verify (applied) | 18755570 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/boise-idaho-treefort-music-hall-2027-03-16-7-30-pm/concert/18755570 | - |
| tm-dropkick-murphys-2027-boston-vv1avzkfygkdomyjz | dropkick-murphys | verify (applied) | 18683920 | https://seatgeek.com/dropkick-murphys-tickets/boston-massachusetts-citizens-house-of-blues-boston-2027-03-17-5-pm/concert/18683920 | - |
| tm-death-cab-for-cutie-2027-saint-augustine-z7r9jz1aavgpy | death-cab-for-cutie | verify (applied) | 18604673 | https://seatgeek.com/death-cab-for-cutie-tickets/saint-augustine-florida-st-augustine-amphitheatre-2027-03-17-7-pm/concert/18604673 | - |
| tm-valley-2027-new-york-z7r9jz1aavzfm | valley | verify (applied) | 18643169 | https://seatgeek.com/valley-tickets/new-york-new-york-webster-hall-2027-03-17-8-pm/concert/18643169 | - |
| tm-niall-horan-2027-saint-paul-z7r9jz1a704vb | niall-horan | verify (applied) | 18235523 | https://seatgeek.com/niall-horan-tickets/saint-paul-minnesota-grand-casino-arena-2027-03-17-7-30-pm/concert/18235523 | - |
| tm-grace-potter-2027-jackson-z7r9jz1aaak_v | grace-potter | verify (applied) | 18755571 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/jackson-wyoming-jackson-hole-center-for-the-arts-2-2027-03-17-7-30-pm/concert/18755571 | - |
| tm-michelle-branch-2027-denver-z7r9jz1aavkbw | michelle-branch | verify (applied) | 18650112 | https://seatgeek.com/michelle-branch-tickets/denver-colorado-mission-ballroom-2027-03-17-8-pm/concert/18650112 | - |
| tm-interpol-2027-san-antonio-z7r9jz1aa70ja | interpol | verify (applied) | 18710345 | https://seatgeek.com/interpol-tickets/san-antonio-texas-the-espee-2027-03-18-7-30-pm/concert/18710345 | - |
| tm-too-many-zooz-2027-frisco-z7r9jz1aaeep4 | too-many-zooz | verify (applied) | 18826503 | https://seatgeek.com/too-many-zooz-tickets/frisco-colorado-10-mile-music-hall-2027-03-18-8-30-pm/concert/18826503 | - |
| tm-vnv-nation-2027-mesa-z7r9jz1a7qp8u | vnv-nation | verify (applied) | 18165972 | https://seatgeek.com/vnv-nation-tickets/mesa-arizona-nile-theater-mesa-2027-03-18-8-pm/concert/18165972 | - |
| tm-yuridia-2027-edinburg-z7r9jz1aav-_y | yuridia | verify (applied) | 18570410 | https://seatgeek.com/yuridia-tickets/edinburg-texas-bert-ogden-arena-2027-03-19-8-pm/concert/18570410 | - |
| tm-hans-zimmer-2027-kansas-city-z7r9jz1aavvq6 | hans-zimmer | verify (applied) | 18601968 | https://seatgeek.com/hans-zimmer-tickets/kansas-city-missouri-t-mobile-center-2027-03-19-8-pm/concert/18601968 | - |
| tm-grace-potter-2027-salt-lake-city-z7r9jz1aaak_g | grace-potter | verify (applied) | 18755572 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/salt-lake-city-utah-rockwell-at-the-complex-2027-03-19-7-30-pm/concert/18755572 | - |
| tm-boyz-ii-men-2027-las-vegas-1kayvp7mgagn4f9 | boyz-ii-men | verify (applied) | 18527876 | https://seatgeek.com/boyz-ii-men-tickets/las-vegas-nevada-the-cosmopolitan-of-las-vegas-2027-03-19-8-pm/concert/18527876 | - |
| tm-michelle-branch-2027-columbus-z7r9jz1aazmzz | michelle-branch | verify (applied) | 18508844 | https://seatgeek.com/michelle-branch-tickets/columbus-ohio-kemba-live-2027-03-20-8-pm/concert/18508844 | - |
| tm-interpol-2027-dallas-z7r9jz1aa7sce | interpol | verify (applied) | 18710347 | https://seatgeek.com/interpol-tickets/dallas-texas-the-bomb-factory-dallas-2027-03-20-8-pm/concert/18710347 | - |
| tm-melissa-etheridge-2027-vashon-z7r9jz1aaakuy | melissa-etheridge | verify (applied) | 18758750 | https://seatgeek.com/melissa-etheridge-tickets/vashon-washington-vashon-center-for-the-arts-2027-03-20-7-30-pm/concert/18758750 | - |
| tm-boyz-ii-men-2027-las-vegas-1kayvp7mgag0pfj | boyz-ii-men | verify (applied) | 18527874 | https://seatgeek.com/boyz-ii-men-tickets/las-vegas-nevada-the-cosmopolitan-of-las-vegas-2027-03-20-8-pm/concert/18527874 | - |
| tm-michelle-branch-2027-royal-oak-z7r9jz1aazmje | michelle-branch | verify (applied) | 18508847 | https://seatgeek.com/michelle-branch-tickets/royal-oak-michigan-royal-oak-music-theatre-2027-03-21-7-pm/concert/18508847 | - |
| tm-pink-martini-2027-charlottesville-z7r9jz1aav-zj | pink-martini | verify (applied) | 18670185 | https://seatgeek.com/pink-martini-tickets/charlottesville-virginia-paramount-theater-charlottesville-2027-03-21-7-30-pm/concert/18670185 | - |
| tm-hans-zimmer-2027-oklahoma-city-z7r9jz1aavvqf | hans-zimmer | verify (applied) | 18601969 | https://seatgeek.com/hans-zimmer-tickets/oklahoma-city-oklahoma-paycom-center-2027-03-21-7-30-pm/concert/18601969 | - |
| tm-cece-winans-2027-nashville-z7r9jz1aaebzs | cece-winans | verify (applied) | 18237649 | https://seatgeek.com/cece-winans-tickets/nashville-tennessee-grand-ole-opry-house-2027-03-21-7-30-pm/concert/18237649 | - |
| tm-melissa-etheridge-2027-vashon-z7r9jz1aaakcz | melissa-etheridge | verify (applied) | 18758748 | https://seatgeek.com/melissa-etheridge-tickets/vashon-washington-vashon-center-for-the-arts-2027-03-21-7-30-pm/concert/18758748 | - |
| tm-blondshell-2027-brooklyn-z7r9jz1a70gjw | blondshell | verify (applied) | 18251059 | https://seatgeek.com/blondshell-tickets/brooklyn-new-york-brooklyn-steel-2027-03-22-8-pm/concert/18251059 | - |
| tm-theory-of-a-deadman-2027-regina-z7r9jz1aavxpg | theory-of-a-deadman | verify (applied) | 18570554 | https://seatgeek.com/theory-of-a-deadman-tickets/regina-canada-conexus-arts-centre-2027-03-22-8-pm/concert/18570554 | - |
| tm-melissa-etheridge-2027-richmond-1aozk4jgkdae_qq | melissa-etheridge | verify (applied) | 18754737 | https://seatgeek.com/melissa-etheridge-tickets/richmond-canada-river-rock-casino-2027-03-23-8-pm/concert/18754737 | - |
| tm-grace-potter-2027-medford-z7r9jz1aaa64t | grace-potter | verify (applied) | 18755582 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/medford-oregon-holly-theatre-2027-03-24-7-30-pm/concert/18755582 | - |
| tm-melissa-etheridge-2027-calgary-1aozk40gkdyyany | melissa-etheridge | verify (applied) | 18754777 | https://seatgeek.com/melissa-etheridge-tickets/calgary-canada-grey-eagle-event-centre-2027-03-25-8-pm/concert/18754777 | - |
| tm-grace-potter-2027-eugene-z7r9jz1aaa64y | grace-potter | verify (applied) | 18755583 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/eugene-oregon-mcdonald-theatre-2027-03-25-7-30-pm/concert/18755583 | - |
| tm-chris-tomlin-2027-nashville-g5viz_6t7chyi | chris-tomlin | verify (applied) | 18159218 | https://seatgeek.com/chris-tomlin-tickets/nashville-tennessee-bridgestone-arena-2027-03-26-7-pm/concert/18159218 | - |
| tm-grace-potter-2027-portland-z7r9jz1aaa64s | grace-potter | verify (applied) | 18755584 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/portland-oregon-mcmenamins-crystal-ballroom-2027-03-26-7-30-pm/concert/18755584 | - |
| tm-melissa-etheridge-2027-enoch-1aozk4pgkdrvn3r | melissa-etheridge | verify (applied) | 18754353 | https://seatgeek.com/melissa-etheridge-tickets/enoch-canada-river-cree-resort-casino-2027-03-26-9-pm/concert/18754353 | - |
| tm-melissa-etheridge-2027-saskatoon-z7r9jz1aaakcv | melissa-etheridge | verify (applied) | 18758749 | https://seatgeek.com/melissa-etheridge-tickets/saskatoon-canada-tcu-place-2027-03-27-7-30-pm/concert/18758749 | - |
| tm-grace-potter-2027-seattle-z7r9jz1aaak_u | grace-potter | verify (applied) | 18755585 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/seattle-washington-the-showbox-2027-03-27-8-pm/concert/18755585 | - |
| tm-melissa-etheridge-2027-regina-z7r9jz1aaakce | melissa-etheridge | verify (applied) | 18758751 | https://seatgeek.com/melissa-etheridge-tickets/regina-canada-conexus-arts-centre-2027-03-29-7-30-pm/concert/18758751 | - |
| tm-melissa-etheridge-2027-winnipeg-1aozk4jgkenj9vg | melissa-etheridge | verify (applied) | 18754333 | https://seatgeek.com/melissa-etheridge-tickets/winnipeg-canada-burton-cummings-theatre-2027-03-30-8-pm/concert/18754333 | - |
| tm-calvin-harris-2027-boston-vv117z_47a1fa9 | calvin-harris | verify (applied) | 18701776 | https://seatgeek.com/calvin-harris-tickets/boston-massachusetts-td-garden-2027-03-31-8-pm/concert/18701776 | - |
| tm-calvin-harris-2027-boston-vv1a8vp3aga2khl4 | calvin-harris | verify (applied) | 18674833 | https://seatgeek.com/calvin-harris-tickets/boston-massachusetts-td-garden-2027-04-01-8-pm/concert/18674833 | - |
| tm-melissa-etheridge-2027-des-moines-vv1akzk4ngkd0rml4 | melissa-etheridge | verify (applied) | 18754305 | https://seatgeek.com/melissa-etheridge-tickets/des-moines-iowa-hoyt-sherman-place-2027-04-01-7-30-pm/concert/18754305 | - |
| tm-cody-jinks-2027-fort-worth-z7r9jz1aaakr8 | cody-jinks | verify (applied) | 18754084 | https://seatgeek.com/cody-jinks-tickets/fort-worth-texas-billy-bob-s-texas-2027-04-01-9-pm/concert/18754084 | - |
| tm-calvin-harris-2027-baltimore-1ka8vp3_ga2r9p0 | calvin-harris | verify (applied) | 18674835 | https://seatgeek.com/calvin-harris-tickets/baltimore-maryland-cfg-bank-arena-2027-04-02-8-pm/concert/18674835 | - |
| tm-melissa-etheridge-2027-nashville-vv1aazk4xgkdnma5h | melissa-etheridge | verify (applied) | 18754809 | https://seatgeek.com/melissa-etheridge-tickets/nashville-indiana-brown-county-music-center-2027-04-02-8-pm/concert/18754809 | - |
| tm-hannah-harper-2027-philadelphia-g5viz_4q8cis7 | hannah-harper | verify (applied) | 18750207 | https://seatgeek.com/hannah-harper-tickets/philadelphia-mississippi-ellis-theater-1-2027-04-02-7-30-pm/concert/18750207 | - |
| tm-cody-jinks-2027-fort-worth-z7r9jz1aaakrz | cody-jinks | verify (applied) | 18754086 | https://seatgeek.com/cody-jinks-tickets/fort-worth-texas-billy-bob-s-texas-2027-04-02-10-pm/concert/18754086 | - |
| tm-hannah-harper-2027-huntsville-1aozk4jgkdjcgyp | hannah-harper | verify (applied) | 18754832 | https://seatgeek.com/hannah-harper-tickets/huntsville-alabama-vbc-mars-music-hall-2027-04-03-7-30-pm/concert/18754832 | - |
| tm-calvin-harris-2027-boston-vv1a8vp49ga5l0kw | calvin-harris | verify (applied) | 18708084 | https://seatgeek.com/calvin-harris-tickets/boston-massachusetts-td-garden-2027-04-04-8-pm/concert/18708084 | - |
| tm-melissa-etheridge-2027-milwaukee-z7r9jz1aaakcd | melissa-etheridge | verify (applied) | 18758752 | https://seatgeek.com/melissa-etheridge-tickets/milwaukee-wisconsin-pabst-theater-2027-04-05-8-pm/concert/18758752 | - |
| tm-melissa-etheridge-2027-shipshewana-z7r9jz1aaakap | melissa-etheridge | verify (applied) | 18758753 | https://seatgeek.com/melissa-etheridge-tickets/shipshewana-indiana-blue-gate-performing-arts-center-2027-04-06-7-30-pm/concert/18758753 | - |
| tm-calvin-harris-2027-brooklyn-16yzk4k-yza5e8ka | calvin-harris | verify (applied) | 18701775 | https://seatgeek.com/calvin-harris-tickets/brooklyn-new-york-barclays-center-2027-04-06-8-pm/concert/18701775 | - |
| tm-calvin-harris-2027-brooklyn-16dzz_4c6g7nsw_ | calvin-harris | verify (applied) | 18701777 | https://seatgeek.com/calvin-harris-tickets/brooklyn-new-york-barclays-center-2027-04-07-8-pm/concert/18701777 | - |
| tm-tori-kelly-2027-nashville-g5viz_pmv-gvm | tori-kelly | verify (applied) | 18778546 | https://seatgeek.com/tori-kelly-tickets/nashville-tennessee-the-truth-nashville-2027-04-07-7-30-pm/concert/18778546 | - |
| tm-missio-2027-dallas-z7r9jz1aazive | missio | verify (applied) | 18835278 | https://seatgeek.com/missio-tickets/dallas-texas-puzzles-deep-ellum-2027-04-08-6-pm/concert/18835278 | - |
| tm-calvin-harris-2027-philadelphia-1ayzk4agkew8jvi | calvin-harris | verify (applied) | 18674834 | https://seatgeek.com/calvin-harris-tickets/philadelphia-pennsylvania-xfinity-mobile-arena-2027-04-08-8-pm/concert/18674834 | - |
| tm-calvin-harris-2027-brooklyn-1ayzk4fgkeyujwu | calvin-harris | verify (applied) | 18674836 | https://seatgeek.com/calvin-harris-tickets/brooklyn-new-york-barclays-center-2027-04-09-8-pm/concert/18674836 | - |
| tm-missio-2027-austin-z7r9jz1aazivt | missio | verify (applied) | 18823420 | https://seatgeek.com/missio-tickets/austin-texas-come-and-take-it-live-2027-04-10-6-pm/concert/18823420 | - |
| tm-melissa-etheridge-2027-columbus-z7r9jz1aaakc7 | melissa-etheridge | verify (applied) | 18862284 | https://seatgeek.com/melissa-etheridge-tickets/columbus-georgia-rivercenter-2027-04-10-7-30-pm/concert/18862284 | - |
| tm-calvin-harris-2027-brooklyn-16yzk4ov9zau1f7g | calvin-harris | verify (applied) | 18699752 | https://seatgeek.com/calvin-harris-tickets/brooklyn-new-york-barclays-center-2027-04-10-8-pm/concert/18699752 | - |
| tm-tori-kelly-2027-atlanta-vvg1zz_pr5yym7 | tori-kelly | verify (applied) | 18778552 | https://seatgeek.com/tori-kelly-tickets/atlanta-georgia-the-tabernacle-atlanta-2027-04-10-8-pm/concert/18778552 | - |
| tm-nickelback-2027-seattle-vvg1hz_f5mpsjc | nickelback | verify (applied) | 18664605 | https://seatgeek.com/nickelback-tickets/seattle-washington-climate-pledge-arena-2027-04-10-6-30-pm/concert/18664605 | - |
| tm-def-leppard-2027-austin-g5diz_f1_s12h | def-leppard | verify (applied) | 18662399 | https://seatgeek.com/def-leppard-tickets/austin-texas-moody-center-atx-2027-04-13-7-pm/concert/18662399 | - |
| tm-melissa-etheridge-2027-charlotte-z7r9jz1aaakzi | melissa-etheridge | verify (applied) | 18754612 | https://seatgeek.com/melissa-etheridge-tickets/charlotte-north-carolina-belk-theater-at-blumenthal-performing-arts-center-2027-04-13-8-pm/concert/18754612 | - |
| tm-nickelback-2027-sacramento-g5vyz_f9d-9xg | nickelback | verify (applied) | 18664610 | https://seatgeek.com/nickelback-tickets/sacramento-california-golden-1-center-2027-04-13-6-30-pm/concert/18664610 | - |
| tm-feid-2027-fresno-g5vyz_pcewaox | feid | verify (applied) | 18746757 | https://seatgeek.com/feid-tickets/fresno-california-save-mart-center-2027-04-13-8-pm/concert/18746757 | - |
| tm-melissa-etheridge-2027-york-z7r9jz1aaakca | melissa-etheridge | verify (applied) | 18758760 | https://seatgeek.com/melissa-etheridge-tickets/york-pennsylvania-appell-center-for-the-performing-arts-strand-theatre-2027-04-15-7-30-pm/concert/18758760 | - |
| tm-feid-2027-phoenix-1a_zk4ngkd1yaxd | feid | verify (applied) | 18746758 | https://seatgeek.com/feid-tickets/phoenix-arizona-mortgage-matchup-center-2027-04-15-8-pm/concert/18746758 | - |
| tm-haiden-henderson-2027-orlando-z7r9jz1aaevq0 | haiden-henderson | verify (applied) | 18759346 | https://seatgeek.com/haiden-henderson-tickets/orlando-florida-the-beacham-2027-04-16-7-pm/concert/18759346 | - |
| tm-melissa-etheridge-2027-portsmouth-z7r9jz1aaakck | melissa-etheridge | verify (applied) | 18758764 | https://seatgeek.com/melissa-etheridge-tickets/portsmouth-virginia-rivers-casino-portsmouth-event-center-2027-04-16-8-pm/concert/18758764 | - |
| tm-meshuggah-2027-portland-vvg1hz_4pdt01r | meshuggah | verify (applied) | 18724669 | https://seatgeek.com/meshuggah-tickets/portland-oregon-moda-center-2027-04-16-7-pm/concert/18724669 | - |
| tm-melissa-etheridge-2027-north-myrtle-beach-z7r9jz1aaakc6 | melissa-etheridge | verify (applied) | 18758762 | https://seatgeek.com/melissa-etheridge-tickets/north-myrtle-beach-south-carolina-alabama-theatre-north-myrtle-beach-2027-04-17-7-pm/concert/18758762 | - |
| tm-the-dead-south-2027-cleveland-z7r9jz1aaa67e | the-dead-south | verify (applied) | 18760425 | https://seatgeek.com/the-dead-south-tickets/cleveland-ohio-agora-theatre-2027-04-17-8-pm/concert/18760425 | - |
| tm-meshuggah-2027-seattle-vvg1hz_4kkbgac | meshuggah | verify (applied) | 18724671 | https://seatgeek.com/meshuggah-tickets/seattle-washington-paramount-theatre-wa-2027-04-17-7-pm/concert/18724671 | - |
| tm-the-dead-south-2027-pittsburgh-z7r9jz1aaakfy | the-dead-south | verify (applied) | 18760427 | https://seatgeek.com/the-dead-south-tickets/pittsburgh-pennsylvania-stage-ae-2027-04-18-6-pm/concert/18760427 | - |
| tm-nickelback-2027-anaheim-vv1aazk4kgkeh-rr7 | nickelback | verify (applied) | 18664614 | https://seatgeek.com/nickelback-tickets/anaheim-california-honda-center-2027-04-18-6-30-pm/concert/18664614 | - |
| tm-carly-rae-jepsen-2027-vancouver-1av7z_kgklk3dkw | carly-rae-jepsen | verify (applied) | 18639054 | https://seatgeek.com/carly-rae-jepsen-tickets/vancouver-canada-orpheum-theatre-vancouver-2027-04-18-7-30-pm/concert/18639054 | - |
| tm-nothing-but-thieves-2027-boston-vvg17z_5qrro-j | nothing-but-thieves | verify (applied) | 18266365 | https://seatgeek.com/nothing-but-thieves-tickets/boston-massachusetts-citizens-house-of-blues-boston-2027-04-19-8-pm/concert/18266365 | - |
| tm-nothing-but-thieves-2027-montreal-17g8v0g65q_kpje | nothing-but-thieves | verify (applied) | 18266366 | https://seatgeek.com/nothing-but-thieves-tickets/montreal-canada-mtelus-2027-04-20-8-pm/concert/18266366 | - |
| tm-melissa-etheridge-2027-springfield-z7r9jz1aaakfo | melissa-etheridge | verify (applied) | 18758767 | https://seatgeek.com/melissa-etheridge-tickets/springfield-missouri-gillioz-theatre-springfield-2027-04-20-8-pm/concert/18758767 | - |
| tm-nickelback-2027-phoenix-1a_zk4kgkd7q1b3 | nickelback | verify (applied) | 18664616 | https://seatgeek.com/nickelback-tickets/phoenix-arizona-mortgage-matchup-center-2027-04-20-6-30-pm/concert/18664616 | - |
| tm-carly-rae-jepsen-2027-san-francisco-g5vyz_kdn9abg | carly-rae-jepsen | verify (applied) | 18639013 | https://seatgeek.com/carly-rae-jepsen-tickets/san-francisco-california-bill-graham-civic-auditorium-2027-04-21-7-30-pm/concert/18639013 | - |
| tm-the-dead-south-2027-new-york-z7r9jz1aaak4a | the-dead-south | verify (applied) | 18760431 | https://seatgeek.com/the-dead-south-tickets/new-york-new-york-webster-hall-2027-04-22-8-pm/concert/18760431 | - |
| tm-the-dead-south-2027-new-haven-z7r9jz1aaa67a | the-dead-south | verify (applied) | 18760433 | https://seatgeek.com/the-dead-south-tickets/new-haven-connecticut-college-street-music-hall-2027-04-23-8-pm/concert/18760433 | - |
| tm-ha-ash-2027-rosemont-vv1fvzvpg_o4z7ueuv | ha-ash | verify (applied) | 18608866 | https://seatgeek.com/ha-ash-tickets/rosemont-illinois-rosemont-theatre-2027-04-23-8-pm/concert/18608866 | - |
| tm-harry-styles-2027-pasadena-vvg1iz_3npi4df | harry-styles | verify (applied) | 18579675 | https://seatgeek.com/harry-styles-tickets/pasadena-california-rose-bowl-stadium-2027-04-23-7-45-pm/concert/18579675 | - |
| tm-carly-rae-jepsen-2027-san-diego-vvg1iz_kmdzlco | carly-rae-jepsen | verify (applied) | 18639015 | https://seatgeek.com/carly-rae-jepsen-tickets/san-diego-california-petco-park-2027-04-23-7-30-pm/concert/18639015 | - |
| tm-kenny-chesney-2027-tampa-vvg1vz_3xhd4sr | kenny-chesney | verify (applied) | 18591990 | https://seatgeek.com/kenny-chesney-tickets/tampa-florida-raymond-james-stadium-2027-04-24-4-30-pm/concert/18591990 | - |
| tm-luke-combs-2027-philadelphia-vv17fz_8gklpk2ll | luke-combs | verify (applied) | 18493399 | https://seatgeek.com/luke-combs-tickets/philadelphia-pennsylvania-lincoln-financial-field-2027-04-24-5-20-pm/concert/18493399 | - |
| tm-the-dead-south-2027-boston-z7r9jz1aaa67f | the-dead-south | verify (applied) | 18760435 | https://seatgeek.com/the-dead-south-tickets/boston-massachusetts-roadrunner-boston-2027-04-24-8-pm/concert/18760435 | - |
| tm-nickelback-2027-denver-g5vzz_fpgv_um | nickelback | verify (applied) | 18664617 | https://seatgeek.com/nickelback-tickets/denver-colorado-ball-arena-2027-04-24-6-30-pm/concert/18664617 | - |
| tm-meshuggah-2027-oakland-g5vyz_4hq7g_c | meshuggah | verify (applied) | 18724676 | https://seatgeek.com/meshuggah-tickets/oakland-california-fox-theater-oakland-2027-04-24-7-pm/concert/18724676 | - |
| tm-harry-styles-2027-pasadena-vvg1iz_3ntnu7b | harry-styles | verify (applied) | 18579674 | https://seatgeek.com/harry-styles-tickets/pasadena-california-rose-bowl-stadium-2027-04-24-7-45-pm/concert/18579674 | - |
| tm-melissa-etheridge-2027-tucson-z7r9jz1aaakca | melissa-etheridge | verify (applied) | 18758766 | https://seatgeek.com/melissa-etheridge-tickets/tucson-arizona-fox-tucson-theatre-2027-04-24-7-30-pm/concert/18758766 | - |
| tm-calvin-harris-2027-austin-g5diz_fjhnaqg | calvin-harris | verify (applied) | 18674845 | https://seatgeek.com/calvin-harris-tickets/austin-texas-moody-center-atx-2027-04-25-8-pm/concert/18674845 | - |
| tm-ha-ash-2027-denver-g5vzz_k1t3qaq | ha-ash | verify (applied) | 18608841 | https://seatgeek.com/ha-ash-tickets/denver-colorado-paramount-theatre-co-2027-04-25-8-pm/concert/18608841 | - |
| tm-meshuggah-2027-inglewood-vvg1iz_4feeal9 | meshuggah | verify (applied) | 18724679 | https://seatgeek.com/meshuggah-tickets/inglewood-california-youtube-theater-2027-04-25-7-pm/concert/18724679 | - |
| tm-feid-2027-anaheim-vv1aazk4ngkd1rclp | feid | verify (applied) | 18749073 | https://seatgeek.com/feid-tickets/anaheim-california-honda-center-2027-04-25-8-pm/concert/18749073 | - |
| tm-cody-jinks-2027-las-vegas-1a9zk40gkdisrrp | cody-jinks | verify (applied) | 18754094 | https://seatgeek.com/cody-jinks-tickets/las-vegas-nevada-fontainebleau-at-liv-las-vegas-2027-04-25-8-pm/concert/18754094 | - |
| tm-the-dead-south-2027-columbus-z7r9jz1aaa67t | the-dead-south | verify (applied) | 18760437 | https://seatgeek.com/the-dead-south-tickets/columbus-ohio-kemba-live-2027-04-26-7-pm/concert/18760437 | - |
| tm-foreigner-2027-new-york-g5diz_oohwwkw | foreigner | verify (applied) | 18550110 | https://seatgeek.com/foreigner-tickets/new-york-new-york-beacon-theatre-2027-04-27-8-pm/concert/18550110 | - |
| tm-meshuggah-2027-phoenix-16_zk4bafza5uakd | meshuggah | verify (applied) | 18724681 | https://seatgeek.com/meshuggah-tickets/phoenix-arizona-arizona-financial-theatre-2027-04-27-7-pm/concert/18724681 | - |
| tm-niall-horan-2027-atlanta-vvg1zz_1hoxudt | niall-horan | verify (applied) | 18235542 | https://seatgeek.com/niall-horan-tickets/atlanta-georgia-state-farm-arena-1-2027-04-28-7-30-pm/concert/18235542 | - |
| tm-ha-ash-2027-seattle-vvg1hz_k1hjj1j | ha-ash | verify (applied) | 18608843 | https://seatgeek.com/ha-ash-tickets/seattle-washington-paramount-theatre-wa-2027-04-28-8-pm/concert/18608843 | - |
| tm-niall-horan-2027-new-orleans-g5viz_1xkcnon | niall-horan | verify (applied) | 18235543 | https://seatgeek.com/niall-horan-tickets/new-orleans-louisiana-smoothie-king-center-2027-04-29-7-30-pm/concert/18235543 | - |
| tm-feid-2027-inglewood-vv1aazk4ngkdggctr | feid | verify (applied) | 18746765 | https://seatgeek.com/feid-tickets/inglewood-california-intuit-dome-2027-04-29-8-pm/concert/18746765 | - |
| tm-hannah-harper-2027-greensboro-g5evz_4u2tplb | hannah-harper | verify (applied) | 18754873 | https://seatgeek.com/hannah-harper-tickets/greensboro-north-carolina-piedmont-hall-1-2027-04-30-7-30-pm/concert/18754873 | - |
| tm-meshuggah-2027-houston-g5diz_48jqg5z | meshuggah | verify (applied) | 18724683 | https://seatgeek.com/meshuggah-tickets/houston-texas-bayou-music-center-2027-04-30-7-pm/concert/18724683 | - |
| tm-calvin-harris-2027-chicago-vv1a7zk4fgkdzmu0d | calvin-harris | verify (applied) | 18674846 | https://seatgeek.com/calvin-harris-tickets/chicago-illinois-united-center-2027-04-30-8-pm/concert/18674846 | - |
| tm-mei-semones-2027-boise-z7r9jz1aaekjo | mei-semones | verify (applied) | 18832985 | https://seatgeek.com/mei-semones-tickets/boise-idaho-shrine-social-club-2027-04-30-7-pm/concert/18832985 | - |
| tm-two-friends-2027-morrison-z7r9jz1aa76-a | two-friends | verify (applied) | 18683907 | https://seatgeek.com/two-friends-tickets/morrison-colorado-red-rocks-amphitheatre-2027-04-30-7-pm/concert/18683907 | - |
| tm-harry-styles-2027-pasadena-vvg1iz_3bgqfli | harry-styles | verify (applied) | 18592702 | https://seatgeek.com/harry-styles-tickets/pasadena-california-rose-bowl-stadium-2027-04-30-7-30-pm/concert/18592702 | - |
| tm-carly-rae-jepsen-2027-las-vegas-1avjz_kgksxz4qo | carly-rae-jepsen | verify (applied) | 18639019 | https://seatgeek.com/carly-rae-jepsen-tickets/las-vegas-nevada-the-cosmopolitan-of-las-vegas-2027-04-30-7-30-pm/concert/18639019 | - |
| tm-luke-combs-2027-foxborough-vv177z_8gkinn93w | luke-combs | verify (applied) | 18493402 | https://seatgeek.com/luke-combs-tickets/foxborough-massachusetts-gillette-stadium-2027-05-01-5-45-pm/concert/18493402 | - |
| tm-a-perfect-circle-2027-newark-vv1aezkfzgkecfwzd | a-perfect-circle | verify (applied) | 18632523 | https://seatgeek.com/a-perfect-circle-tickets/newark-new-jersey-prudential-center-2027-05-01-8-pm/concert/18632523 | - |
| tm-haiden-henderson-2027-milwaukee-z7r9jz1aaeea6 | haiden-henderson | verify (applied) | 18788933 | https://seatgeek.com/haiden-henderson-tickets/milwaukee-wisconsin-the-rave-eagles-club-2027-05-01-8-pm/concert/18788933 | - |
| tm-mei-semones-2027-salt-lake-city-z7r9jz1aaefc8 | mei-semones | verify (applied) | 18797980 | https://seatgeek.com/mei-semones-tickets/salt-lake-city-utah-kilby-court-salt-lake-city-2027-05-01-7-pm/concert/18797980 | - |
| tm-josiah-queen-2027-glendale-1fk8vpavkaz7g1ee | josiah-queen | verify (applied) | 18574526 | https://seatgeek.com/josiah-queen-tickets/glendale-arizona-desert-diamond-arena-2027-05-01-7-pm/concert/18574526 | - |
| tm-harry-styles-2027-pasadena-vvg1iz_3bg-0lz | harry-styles | verify (applied) | 18592701 | https://seatgeek.com/harry-styles-tickets/pasadena-california-rose-bowl-stadium-2027-05-01-7-30-pm/concert/18592701 | - |
| tm-carly-rae-jepsen-2027-phoenix-1kk8vpc_gacbk4n | carly-rae-jepsen | verify (applied) | 18639020 | https://seatgeek.com/carly-rae-jepsen-tickets/phoenix-arizona-arizona-financial-theatre-2027-05-01-7-30-pm/concert/18639020 | - |
| tm-lola-young-2027-san-francisco-g5vyz_f6gluub | lola-young | verify (applied) | 18649721 | https://seatgeek.com/lola-young-tickets/san-francisco-california-bill-graham-civic-auditorium-2027-05-01-8-pm/concert/18649721 | - |
| tm-the-dead-south-2027-asheville-z7r9jz1aaa6ao | the-dead-south | verify (applied) | 18760441 | https://seatgeek.com/the-dead-south-tickets/asheville-north-carolina-asheville-yards-2027-05-02-7-pm/concert/18760441 | - |
| tm-hannah-harper-2027-charlotte-g5evz_4bybnb7 | hannah-harper | verify (applied) | 18754499 | https://seatgeek.com/hannah-harper-tickets/charlotte-north-carolina-the-fillmore-charlotte-2027-05-02-7-30-pm/concert/18754499 | - |
| tm-calvin-harris-2027-chicago-vv167zk4319zac1ud5 | calvin-harris | verify (applied) | 18701999 | https://seatgeek.com/calvin-harris-tickets/chicago-illinois-united-center-2027-05-02-7-30-pm/concert/18701999 | - |
| tm-the-warning-2027-houston-g5diz_30oeism | the-warning | verify (applied) | 18590299 | https://seatgeek.com/the-warning-tickets/houston-texas-bayou-music-center-2027-05-02-8-pm/concert/18590299 | - |
| tm-the-dead-south-2027-atlanta-z7r9jz1aaa6az | the-dead-south | verify (applied) | 18760503 | https://seatgeek.com/the-dead-south-tickets/atlanta-georgia-the-eastern-atlanta-2027-05-03-8-pm/concert/18760503 | - |
| tm-too-many-zooz-2027-oklahoma-city-z7r9jz1aaee-e | too-many-zooz | verify (applied) | 18830060 | https://seatgeek.com/too-many-zooz-tickets/oklahoma-city-oklahoma-beer-city-music-hall-2027-05-03-8-pm/concert/18830060 | - |
| tm-meshuggah-2027-irving-vvg1yz_4faiuks | meshuggah | verify (applied) | 18724688 | https://seatgeek.com/meshuggah-tickets/irving-texas-the-pavilion-at-toyota-music-factory-2027-05-04-7-pm/concert/18724688 | - |
| tm-lola-young-2027-los-angeles-vv16azk4e0kza8aeaf | lola-young | verify (applied) | 18649723 | https://seatgeek.com/lola-young-tickets/los-angeles-california-the-greek-theatre-los-angeles-2027-05-04-8-pm/concert/18649723 | - |
| tm-mei-semones-2027-lexington-z7r9jz1aaek09 | mei-semones | verify (applied) | 18823787 | https://seatgeek.com/mei-semones-tickets/lexington-kentucky-the-burl-2027-05-06-8-pm/concert/18823787 | - |
| tm-haiden-henderson-2027-salt-lake-city-z7r9jz1aaeefa | haiden-henderson | verify (applied) | 18814370 | https://seatgeek.com/haiden-henderson-tickets/salt-lake-city-utah-the-grand-at-the-complex-2027-05-06-8-pm/concert/18814370 | - |
| tm-hannah-harper-2027-jim-thorpe-vv1aezk4jgkdldw-w | hannah-harper | verify (applied) | 18754371 | https://seatgeek.com/hannah-harper-tickets/jim-thorpe-pennsylvania-penns-peak-2027-05-08-8-pm/concert/18754371 | - |
| tm-too-many-zooz-2027-portland-z7r9jz1aaeerf | too-many-zooz | verify (applied) | 18819896 | https://seatgeek.com/too-many-zooz-tickets/portland-oregon-revolution-hall-portland-2027-05-13-8-pm/concert/18819896 | - |
| tm-hannah-harper-2027-valparaiso-vv17jz_fgkiiacxj | hannah-harper | verify (applied) | 18754773 | https://seatgeek.com/hannah-harper-tickets/valparaiso-indiana-northwest-health-amphitheater-at-central-park-plaza-2027-05-15-7-pm/concert/18754773 | - |
| tm-hannah-harper-2027-augusta-vvg1zz_pq1iixu | hannah-harper | verify (applied) | 18754463 | https://seatgeek.com/hannah-harper-tickets/augusta-georgia-bell-auditorium-2027-05-20-8-pm/concert/18754463 | - |
| tm-chris-tomlin-2027-morrison-z7r9jz1aaa9vg | chris-tomlin | verify (applied) | 18786631 | https://seatgeek.com/chris-tomlin-tickets/morrison-colorado-red-rocks-amphitheatre-2027-05-24-7-30-pm/concert/18786631 | - |
| tm-flans-2027-grand-prairie-z7r9jz1aaeaoe | flans | verify (applied) | 18791084 | https://seatgeek.com/flans-tickets/grand-prairie-texas-texas-trust-cu-theatre-2027-05-28-8-pm/concert/18791084 | - |
| tm-mat-kearney-2027-dallas-z7r9jz1aa7s_b | mat-kearney | verify (applied) | 18794192 | https://seatgeek.com/mat-kearney-tickets/dallas-texas-majestic-theatre-dallas-2027-08-14-8-pm/concert/18794192 | - |
| tm-mat-kearney-2027-boise-z7r9jz1aa7yr7 | mat-kearney | verify (applied) | 18830979 | https://seatgeek.com/mat-kearney-tickets/boise-idaho-treefort-music-hall-2027-09-01-8-pm/concert/18830979 | - |
| tm-meshuggah-2027-omaha-1aozk4fgkd-wmvg | meshuggah | verify (applied) | 18724647 | https://seatgeek.com/meshuggah-tickets/omaha-nebraska-steelhouse-omaha-2027-02-21-7-pm/concert/18724647 | - |
| tm-phoebe-bridgers-2027-edmonton-1av7z_pgkm691wt | phoebe-bridgers | verify (applied) | 18785990 | https://seatgeek.com/phoebe-bridgers-tickets/edmonton-canada-rogers-place-2027-02-21-6-30-pm/concert/18785990 | - |
| tm-blue-october-2027-reno-17c8v0g61lh4py0 | blue-october | verify (applied) | 18238662 | https://seatgeek.com/blue-october-tickets/reno-nevada-silver-legacy-casino-2027-02-21-7-pm/concert/18238662 | - |
| tm-yuridia-2027-inglewood-vvg1iz_33c4njl | yuridia | verify (applied) | 18584334 | https://seatgeek.com/yuridia-tickets/inglewood-california-youtube-theater-2027-02-21-8-pm/concert/18584334 | - |
| tm-karan-aujla-2026-sacramento-g5vyz_3m-gnbm | karan-aujla | verify (applied) | 18592286 | https://seatgeek.com/karan-aujla-tickets/sacramento-california-golden-1-center-2027-02-21-8-pm/concert/18592286 | - |
| tm-breaking-benjamin-2027-peoria-vv1kvyvp4yga29pez | breaking-benjamin | verify (applied) | 18742700 | https://seatgeek.com/breaking-benjamin-tickets/peoria-illinois-peoria-civic-center-arena-2027-02-22-6-30-pm/concert/18742700 | - |
| tm-the-lemonheads-2027-houston-g5diz_3mypste | the-lemonheads | verify (applied) | 18594767 | https://seatgeek.com/the-lemonheads-tickets/houston-texas-white-oak-music-hall-upstairs-2027-02-22-7-30-pm/concert/18594767 | - |
| tm-breaking-benjamin-2027-louisville-1kaovp4zgaui0w6 | breaking-benjamin | verify (applied) | 18742710 | https://seatgeek.com/breaking-benjamin-tickets/louisville-kentucky-kfc-yum-center-2027-02-23-6-30-pm/concert/18742710 | - |
| tm-olivia-rodrigo-2027-brooklyn-1adzz_agkvwkupi | olivia-rodrigo | verify (applied) | 18226585 | https://seatgeek.com/olivia-rodrigo-tickets/brooklyn-new-york-barclays-center-2027-02-23-7-pm/concert/18226585 | - |
| tm-daughtry-2027-detroit-vv1kezvpg_ga5zp8l | daughtry | verify (applied) | 18632929 | https://seatgeek.com/daughtry-tickets/detroit-michigan-the-fillmore-detroit-2027-02-23-8-pm/concert/18632929 | - |
| tm-dropkick-murphys-2027-lexington-1apzk48gkdukuzi | dropkick-murphys | verify (applied) | 18754949 | https://seatgeek.com/dropkick-murphys-tickets/lexington-kentucky-the-rail-3-2027-02-23-7-pm/concert/18754949 | - |
| tm-polyphia-2027-minneapolis-vv16kzkfbfazacg5v8 | polyphia | verify (applied) | 18312324 | https://seatgeek.com/polyphia-tickets/minneapolis-minnesota-uptown-theater-minneapolis-2027-02-23-7-30-pm/concert/18312324 | - |
| tm-hans-zimmer-2027-philadelphia-1kgzvpgaga1lecy | hans-zimmer | verify (applied) | 18601920 | https://seatgeek.com/hans-zimmer-tickets/philadelphia-pennsylvania-xfinity-mobile-arena-2027-02-23-7-30-pm/concert/18601920 | - |
| tm-chelsea-cutler-2027-minneapolis-vv17bz_kgkswys5j | chelsea-cutler | verify (applied) | 18639194 | https://seatgeek.com/chelsea-cutler-tickets/minneapolis-minnesota-fillmore-minneapolis-2027-02-23-6-30-pm/concert/18639194 | - |
| tm-remi-wolf-2027-washington-1a4zk46gketspla | remi-wolf | verify (applied) | 18664756 | https://seatgeek.com/remi-wolf-tickets/washington-district-of-columbia-the-anthem-dc-2027-02-23-7-30-pm/concert/18664756 | - |
| tm-phoebe-bridgers-2027-winnipeg-1av7z_pgknuq0xy | phoebe-bridgers | verify (applied) | 18760619 | https://seatgeek.com/phoebe-bridgers-tickets/winnipeg-canada-canada-life-centre-2027-02-23-7-30-pm/concert/18760619 | - |
| tm-gracie-abrams-2027-atlanta-vvg1zz_5nqeia0 | gracie-abrams | verify (applied) | 18270553 | https://seatgeek.com/gracie-abrams-tickets/atlanta-georgia-state-farm-arena-1-2027-02-23-8-pm/concert/18270553 | - |
| tm-santana-2027-highland-z7r9jz1aaa4kf | santana | verify (applied) | 18784695 | https://seatgeek.com/santana-tickets/highland-california-yaamava-theater-at-yaamava-resort-and-casino-2027-02-23-8-pm/concert/18784695 | - |
| tm-dropkick-murphys-2027-grand-rapids-vv1afzkfggketsgvf | dropkick-murphys | verify (applied) | 18633551 | https://seatgeek.com/dropkick-murphys-tickets/grand-rapids-michigan-glc-live-at-20-monroe-2027-02-24-7-pm/concert/18633551 | - |
| tm-nickelback-2027-knoxville-g5viz_f9kxnbt | nickelback | verify (applied) | 18664589 | https://seatgeek.com/nickelback-tickets/knoxville-tennessee-thompson-boling-arena-at-food-city-center-2027-02-24-6-30-pm/concert/18664589 | - |
| tm-olivia-rodrigo-2027-brooklyn-1adzz_agkvwfupw | olivia-rodrigo | verify (applied) | 18226587 | https://seatgeek.com/olivia-rodrigo-tickets/brooklyn-new-york-barclays-center-2027-02-24-7-pm/concert/18226587 | - |
| tm-hans-zimmer-2027-boston-vv1avzkftgkdjvzxr | hans-zimmer | verify (applied) | 18601922 | https://seatgeek.com/hans-zimmer-tickets/boston-massachusetts-td-garden-2027-02-24-7-30-pm/concert/18601922 | - |
| tm-daughtry-2027-columbus-vv1ffz_pq6pszd2kv | daughtry | verify (applied) | 18756621 | https://seatgeek.com/daughtry-tickets/columbus-ohio-wexner-center-mershon-auditorium-2027-02-24-7-30-pm/concert/18756621 | - |
| tm-remi-wolf-2027-washington-1a4zk4agkemriif | remi-wolf | verify (applied) | 18786076 | https://seatgeek.com/remi-wolf-tickets/washington-district-of-columbia-the-anthem-dc-2027-02-24-7-30-pm/concert/18786076 | - |
| tm-gracie-abrams-2027-atlanta-vvg1zz_5nqiiai | gracie-abrams | verify (applied) | 18270554 | https://seatgeek.com/gracie-abrams-tickets/atlanta-georgia-state-farm-arena-1-2027-02-24-8-pm/concert/18270554 | - |
| tm-meshuggah-2027-nashville-g5viz_4l7rl-d | meshuggah | verify (applied) | 18724651 | https://seatgeek.com/meshuggah-tickets/nashville-tennessee-the-truth-nashville-2027-02-24-7-pm/concert/18724651 | - |
| tm-polyphia-2027-milwaukee-vvg1jz_gjngwwq | polyphia | verify (applied) | 18312323 | https://seatgeek.com/polyphia-tickets/milwaukee-wisconsin-landmark-credit-union-live-2027-02-24-7-30-pm/concert/18312323 | - |
| tm-valley-2027-vancouver-1av7z_3gkb3hpv9 | valley | verify (applied) | 18606271 | https://seatgeek.com/valley-tickets/vancouver-canada-commodore-ballroom-2027-02-24-7-pm/concert/18606271 | - |
| tm-air-supply-2027-calgary-1aozkf0gkev7qvg | air-supply | verify (applied) | 18594382 | https://seatgeek.com/air-supply-tickets/calgary-canada-grey-eagle-event-centre-2027-02-24-7-pm/concert/18594382 | - |
| tm-tommy-emmanuel-2027-grand-junction-g5vzz_fdgnqkn | tommy-emmanuel | verify (applied) | 18704175 | https://seatgeek.com/tommy-emmanuel-tickets/grand-junction-colorado-avalon-theatre-co-2027-02-24-7-30-pm/concert/18704175 | - |
| tm-blue-october-2027-spokane-g5vzz_1rinhtu | blue-october | verify (applied) | 18238522 | https://seatgeek.com/blue-october-tickets/spokane-washington-knitting-factory-spokane-2027-02-24-8-pm/concert/18238522 | - |
| tm-breaking-benjamin-2027-columbus-vv1aazk49gkeujesy | breaking-benjamin | verify (applied) | 18742717 | https://seatgeek.com/breaking-benjamin-tickets/columbus-ohio-nationwide-arena-2027-02-25-6-30-pm/concert/18742717 | - |
| tm-tobymac-2027-jacksonville-1axzkf_gkdts4j7 | tobymac | verify (applied) | 18542783 | https://seatgeek.com/tobymac-tickets/jacksonville-florida-vystar-veterans-memorial-arena-2027-02-25-7-pm/concert/18542783 | - |
| tm-the-red-clay-strays-2027-estero-vvg1vz_ks60_np | the-red-clay-strays | verify (applied) | 18639080 | https://seatgeek.com/the-red-clay-strays-tickets/estero-florida-hertz-arena-2027-02-25-7-pm/concert/18639080 | - |
| tm-polyphia-2027-chicago-vvg18z_gjsjbx- | polyphia | verify (applied) | 18312332 | https://seatgeek.com/polyphia-tickets/chicago-illinois-byline-bank-aragon-ballroom-2027-02-25-6-pm/concert/18312332 | - |
| tm-michelle-branch-2027-charleston-g5evz_8w8tpxk | michelle-branch | verify (applied) | 18508823 | https://seatgeek.com/michelle-branch-tickets/charleston-south-carolina-charleston-music-hall-2027-02-25-8-pm/concert/18508823 | - |
| tm-alan-walker-2027-indianapolis-vv1aazkfegkewtmln | alan-walker | verify (applied) | 18591019 | https://seatgeek.com/alan-walker-tickets/indianapolis-indiana-egyptian-room-at-old-national-centre-2027-02-25-8-pm/concert/18591019 | - |
| tm-needtobreathe-2027-madison-vv17jz_3gktprkgd | needtobreathe | verify (applied) | 18621529 | https://seatgeek.com/needtobreathe-tickets/madison-wisconsin-the-sylvee-2027-02-25-7-pm/concert/18621529 | - |
| tm-flans-2027-atlanta-vvg1zz_k5zjmuk | flans | verify (applied) | 18612632 | https://seatgeek.com/flans-tickets/atlanta-georgia-cobb-energy-performing-arts-centre-2027-02-25-8-pm/concert/18612632 | - |
| tm-mei-semones-2027-portland-z7r9jz1aaekpv | mei-semones | verify (applied) | 18850382 | https://seatgeek.com/mei-semones-tickets/portland-maine-space-gallery-2027-02-25-8-pm/concert/18850382 | - |
| tm-blue-october-2027-vancouver-1778v0g61pgtl-u | blue-october | verify (applied) | 18238922 | https://seatgeek.com/blue-october-tickets/vancouver-canada-commodore-ballroom-2027-02-25-7-pm/concert/18238922 | - |
| tm-chelsea-cutler-2027-dallas-vvg1yz_kraozwg | chelsea-cutler | verify (applied) | 18639195 | https://seatgeek.com/chelsea-cutler-tickets/dallas-texas-south-side-ballroom-in-gilley-s-2027-02-25-8-pm/concert/18639195 | - |
| tm-dylan-scott-2027-albuquerque-g5vzz_3mo5e82 | dylan-scott | verify (applied) | 18600938 | https://seatgeek.com/dylan-scott-tickets/albuquerque-new-mexico-kiva-auditorium-at-the-albuquerque-convention-center-2027-02-25-7-30-pm/concert/18600938 | - |
| tm-barry-manilow-2027-las-vegas-17ayvxg62dwuugv | barry-manilow | verify (applied) | 17637120 | https://seatgeek.com/barry-manilow-tickets/las-vegas-nevada-westgate-las-vegas-resort-casino-2027-02-25-7-pm/concert/17637120 | - |
| tm-sylvan-esso-2027-oakland-g5vyz_gf0ezov | sylvan-esso | verify (applied) | 18299166 | https://seatgeek.com/sylvan-esso-tickets/oakland-california-fox-theater-oakland-2027-02-25-8-pm/concert/18299166 | - |
| tm-yuridia-2027-fresno-g5vyz_35vhmjx | yuridia | verify (applied) | 18570392 | https://seatgeek.com/yuridia-tickets/fresno-california-save-mart-center-2027-02-25-8-pm/concert/18570392 | - |
| tm-santana-2027-san-francisco-g5vyz_puhzl3h | santana | verify (applied) | 18784694 | https://seatgeek.com/santana-tickets/san-francisco-california-the-fillmore-san-francisco-2027-02-25-8-pm/concert/18784694 | - |
| tm-metallica-2027-las-vegas-1a9zko-gke0buti | metallica | verify (applied) | 18108450 | https://seatgeek.com/metallica-tickets/las-vegas-nevada-sphere-2027-02-25-8-30-pm/concert/18108450 | - |
| tm-needtobreathe-2027-grand-rapids-vv1afzkfwgkd2p_kw | needtobreathe | verify (applied) | 18621537 | https://seatgeek.com/needtobreathe-tickets/grand-rapids-michigan-glc-live-at-20-monroe-2027-02-26-6-pm/concert/18621537 | - |
| tm-dropkick-murphys-2027-detroit-vv1afzkfggkemn0a8 | dropkick-murphys | verify (applied) | 18633552 | https://seatgeek.com/dropkick-murphys-tickets/detroit-michigan-the-fillmore-detroit-2027-02-26-7-pm/concert/18633552 | - |
| tm-nickelback-2027-hollywood-vvg1vz_fpmhiza | nickelback | verify (applied) | 18664588 | https://seatgeek.com/nickelback-tickets/hollywood-florida-hard-rock-live-hollywood-2027-02-26-6-30-pm/concert/18664588 | - |
| tm-breaking-benjamin-2027-university-park-vv1aezk4pgkdz5iak | breaking-benjamin | verify (applied) | 18742722 | https://seatgeek.com/breaking-benjamin-tickets/university-park-pennsylvania-bryce-jordan-center-2027-02-26-6-30-pm/concert/18742722 | - |
| tm-alan-walker-2027-chicago-vv1k8z_3gyg7zohx | alan-walker | verify (applied) | 18590319 | https://seatgeek.com/alan-walker-tickets/chicago-illinois-byline-bank-aragon-ballroom-2027-02-26-6-pm/concert/18590319 | - |
| tm-daughtry-2027-hershey-vv1aezkfmgkdtwgls | daughtry | verify (applied) | 18632930 | https://seatgeek.com/daughtry-tickets/hershey-pennsylvania-hershey-theatre-hershey-2027-02-26-7-pm/concert/18632930 | - |
| tm-meshuggah-2027-virginia-beach-vv1a8vp4dga5tbtb | meshuggah | verify (applied) | 18724654 | https://seatgeek.com/meshuggah-tickets/virginia-beach-virginia-the-dome-13-2027-02-26-7-pm/concert/18724654 | - |
| tm-polyphia-2027-indianapolis-vv1aazkfbgkd_h8yq | polyphia | verify (applied) | 18536018 | https://seatgeek.com/polyphia-tickets/indianapolis-indiana-egyptian-room-at-old-national-centre-2027-02-26-7-30-pm/concert/18536018 | - |
| tm-hans-zimmer-2027-kanata-1aszkf0gkdalm2x | hans-zimmer | verify (applied) | 18601956 | https://seatgeek.com/hans-zimmer-tickets/kanata-canada-canadian-tire-centre-2027-02-26-7-30-pm/concert/18601956 | - |
| tm-lil-wayne-2027-reading-vv17fz_kgkwwyiai | lil-wayne | verify (applied) | 18128377 | https://seatgeek.com/lil-wayne-tickets/reading-pennsylvania-santander-arena-2027-02-26-7-30-pm/concert/18128377 | - |
| tm-gracie-abrams-2027-charlotte-g5evz_am0wlwu | gracie-abrams | verify (applied) | 18270558 | https://seatgeek.com/gracie-abrams-tickets/charlotte-north-carolina-spectrum-center-charlotte-2027-02-26-8-pm/concert/18270558 | - |
| tm-michelle-branch-2027-atlanta-vvg1zz_8qvo7-q | michelle-branch | verify (applied) | 18508825 | https://seatgeek.com/michelle-branch-tickets/atlanta-georgia-the-tabernacle-atlanta-2027-02-26-8-pm/concert/18508825 | - |
| tm-tobymac-2027-nashville-g5viz_oeqedtw | tobymac | verify (applied) | 18542781 | https://seatgeek.com/tobymac-tickets/nashville-tennessee-bridgestone-arena-2027-02-26-7-pm/concert/18542781 | - |
| tm-flans-2027-charlotte-g5evz_3xf-_ej | flans | verify (applied) | 18612827 | https://seatgeek.com/flans-tickets/charlotte-north-carolina-ovens-auditorium-2027-02-26-8-pm/concert/18612827 | - |
| tm-backstreet-boys-2027-toronto-1avzz_kgkz7-cha | backstreet-boys | verify (applied) | 18657825 | https://seatgeek.com/backstreet-boys-tickets/toronto-canada-rogers-centre-2027-02-26-8-pm/concert/18657825 | - |
| tm-remi-wolf-2027-philadelphia-vv1aovpotga2njys | remi-wolf | verify (applied) | 18664758 | https://seatgeek.com/remi-wolf-tickets/philadelphia-pennsylvania-the-met-philadelphia-2027-02-26-8-pm/concert/18664758 | - |
| tm-phoebe-bridgers-2027-kansas-city-z7r9jz1aaa8zp | phoebe-bridgers | verify (applied) | 18760622 | https://seatgeek.com/phoebe-bridgers-tickets/kansas-city-missouri-t-mobile-center-2027-02-26-7-30-pm/concert/18760622 | - |
| tm-don-omar-2027-rosemont-vvg18z_u5mkrgh | don-omar | verify (applied) | 18325237 | https://seatgeek.com/don-omar-tickets/rosemont-illinois-allstate-arena-2027-02-26-8-pm/concert/18325237 | - |
| tm-dinosaur-jr-2027-nashville-g5viz_o987bgu | dinosaur-jr | verify (applied) | 18540445 | https://seatgeek.com/dinosaur-jr-tickets/nashville-tennessee-brooklyn-bowl-nashville-2027-02-26-8-pm/concert/18540445 | - |
| tm-dylan-scott-2027-prescott-valley-1av0z_3gkmlgghm | dylan-scott | verify (applied) | 18600660 | https://seatgeek.com/dylan-scott-tickets/prescott-valley-arizona-findlay-toyota-center-2027-02-26-7-30-pm/concert/18600660 | - |
| tm-sylvan-esso-2027-los-angeles-vvg10z_gjuyprv | sylvan-esso | verify (applied) | 18299167 | https://seatgeek.com/sylvan-esso-tickets/los-angeles-california-the-wiltern-2027-02-26-7-pm/concert/18299167 | - |
| tm-elevation-worship-2027-tacoma-vvg1hz_35ckwg5 | elevation-worship | verify (applied) | 18590103 | https://seatgeek.com/elevation-worship-tickets/tacoma-washington-tacoma-dome-2027-02-26-7-pm/concert/18590103 | - |
| tm-blue-october-2027-seattle-vvg1hz_1rxwtla | blue-october | verify (applied) | 18238428 | https://seatgeek.com/blue-october-tickets/seattle-washington-moore-theatre-seattle-2027-02-26-8-pm/concert/18238428 | - |
| tm-morat-2027-inglewood-vvg10z_1tsiuwe | morat | verify (applied) | 18252820 | https://seatgeek.com/morat-tickets/inglewood-california-intuit-dome-2027-02-26-8-pm/concert/18252820 | - |
| tm-valley-2027-seattle-vvg1hz_3nsltnp | valley | verify (applied) | 18606330 | https://seatgeek.com/valley-tickets/seattle-washington-neptune-theatre-wa-2027-02-26-8-pm/concert/18606330 | - |
| tm-barry-manilow-2027-las-vegas-17ayvxg62dwcjgy | barry-manilow | verify (applied) | 17637121 | https://seatgeek.com/barry-manilow-tickets/las-vegas-nevada-westgate-las-vegas-resort-casino-2027-02-26-8-pm/concert/17637121 | - |
| tm-dropkick-murphys-2027-london-1a8zkfugkeybnv7 | dropkick-murphys | verify (applied) | 18633555 | https://seatgeek.com/dropkick-murphys-tickets/london-canada-london-music-hall-2027-02-27-7-pm/concert/18633555 | - |
| tm-polyphia-2027-detroit-vvg1oz_ge56_sr | polyphia | verify (applied) | 18312333 | https://seatgeek.com/polyphia-tickets/detroit-michigan-the-fillmore-detroit-2027-02-27-7-30-pm/concert/18312333 | - |
| tm-olivia-rodrigo-2027-brooklyn-1adzz_agkvw1wpg | olivia-rodrigo | verify (applied) | 18227138 | https://seatgeek.com/olivia-rodrigo-tickets/brooklyn-new-york-barclays-center-2027-02-27-7-pm/concert/18227138 | - |
| tm-tobymac-2027-duluth-vvg1zz_oxyi5ps | tobymac | verify (applied) | 18542827 | https://seatgeek.com/tobymac-tickets/duluth-georgia-gas-south-arena-2027-02-27-7-pm/concert/18542827 | - |
| tm-needtobreathe-2027-cincinnati-1kaovpgtgauok5q | needtobreathe | verify (applied) | 18621538 | https://seatgeek.com/needtobreathe-tickets/cincinnati-ohio-andrew-j-brady-music-center-2027-02-27-7-pm/concert/18621538 | - |
| tm-mico-2027-orlando-16efz_fbzg7m_te | mico | verify (applied) | 18666323 | https://seatgeek.com/mico-tickets/orlando-florida-house-of-blues-orlando-2027-02-27-7-pm/concert/18666323 | - |
| tm-meshuggah-2027-baltimore-1a4zk4fgkdwfxtt | meshuggah | verify (applied) | 18724653 | https://seatgeek.com/meshuggah-tickets/baltimore-maryland-the-paramount-baltimore-2027-02-27-7-pm/concert/18724653 | - |
| tm-gracie-abrams-2027-charlotte-g5evz_5ryzbyv | gracie-abrams | verify (applied) | 18270559 | https://seatgeek.com/gracie-abrams-tickets/charlotte-north-carolina-spectrum-center-charlotte-2027-02-27-8-pm/concert/18270559 | - |
| tm-daughtry-2027-bethlehem-vv1aovpg_ga5ljzy | daughtry | verify (applied) | 18632933 | https://seatgeek.com/daughtry-tickets/bethlehem-pennsylvania-wind-creek-event-center-2027-02-27-8-pm/concert/18632933 | - |
| tm-flans-2027-raleigh-g5evz_k_sqdn_ | flans | verify (applied) | 18618099 | https://seatgeek.com/flans-tickets/raleigh-north-carolina-martin-marietta-center-for-the-performing-arts-memorial-auditorium-2027-02-27-8-pm/concert/18618099 | - |
| tm-backstreet-boys-2027-toronto-1avzz_kgkz7xqhp | backstreet-boys | verify (applied) | 18657827 | https://seatgeek.com/backstreet-boys-tickets/toronto-canada-rogers-centre-2027-02-27-8-pm/concert/18657827 | - |
| tm-remi-wolf-2027-new-york-g5dyz_fqhrymh | remi-wolf | verify (applied) | 18664759 | https://seatgeek.com/remi-wolf-tickets/new-york-new-york-radio-city-music-hall-2027-02-27-8-pm/concert/18664759 | - |
| tm-jason-aldean-2027-hollywood-vvg1vz_4r1id24 | jason-aldean | verify (applied) | 18724459 | https://seatgeek.com/jason-aldean-tickets/hollywood-florida-hard-rock-live-hollywood-2027-02-27-8-pm/concert/18724459 | - |
| tm-grace-potter-2027-denver-g5vzz_phlm6bi | grace-potter | verify (applied) | 18755540 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/denver-colorado-fillmore-auditorium-denver-2027-02-27-7-30-pm/concert/18755540 | - |
| tm-cristian-castro-2027-hidalgo-g5diz_a2dt_o4 | cristian-castro | verify (applied) | 18091132 | https://seatgeek.com/cristian-castro-tickets/hidalgo-texas-payne-arena-2027-02-27-8-pm/concert/18091132 | - |
| tm-intocable-2027-nashville-z7r9jz1aaak0d | intocable | verify (applied) | 18786697 | https://seatgeek.com/intocable-tickets/nashville-tennessee-the-pinnacle-nashville-2027-02-27-8-pm/concert/18786697 | - |
| tm-sylvan-esso-2027-santa-ana-vvg10z_26gjjny | sylvan-esso | verify (applied) | 18392607 | https://seatgeek.com/sylvan-esso-tickets/santa-ana-california-the-observatory-2027-02-27-7-pm/concert/18392607 | - |
| tm-the-lemonheads-2027-phoenix-rz7hnez1afgbaf | the-lemonheads | verify (applied) | 18595324 | https://seatgeek.com/the-lemonheads-tickets/phoenix-arizona-crescent-ballroom-2027-02-27-8-pm/concert/18595324 | - |
| tm-barry-manilow-2027-las-vegas-17ayvxg62dw2kgd | barry-manilow | verify (applied) | 17637122 | https://seatgeek.com/barry-manilow-tickets/las-vegas-nevada-westgate-las-vegas-resort-casino-2027-02-27-7-pm/concert/17637122 | - |
| tm-yuridia-2027-wheatland-g5vyz_32kawxi | yuridia | verify (applied) | 18570399 | https://seatgeek.com/yuridia-tickets/wheatland-california-hard-rock-live-sacramento-2027-02-27-8-pm/concert/18570399 | - |
| tm-santana-2027-san-francisco-g5vyz_puqth3t | santana | verify (applied) | 18784692 | https://seatgeek.com/santana-tickets/san-francisco-california-the-fillmore-san-francisco-2027-02-27-8-pm/concert/18784692 | - |
| tm-metallica-2027-las-vegas-1a9zko-gkepzm6y | metallica | verify (applied) | 18108452 | https://seatgeek.com/metallica-tickets/las-vegas-nevada-sphere-2027-02-27-8-30-pm/concert/18108452 | - |
| tm-tobymac-2027-knoxville-g5viz_oeoyvqw | tobymac | verify (applied) | 18542767 | https://seatgeek.com/tobymac-tickets/knoxville-tennessee-thompson-boling-arena-at-food-city-center-2027-02-28-6-30-pm/concert/18542767 | - |
| tm-breaking-benjamin-2027-uncasville-g5vvz_4l6n7hw | breaking-benjamin | verify (applied) | 18742724 | https://seatgeek.com/breaking-benjamin-tickets/uncasville-connecticut-mohegan-sun-arena-2027-02-28-6-30-pm/concert/18742724 | - |
| tm-olivia-rodrigo-2027-brooklyn-1adzz_agkvwuqpx | olivia-rodrigo | verify (applied) | 18229435 | https://seatgeek.com/olivia-rodrigo-tickets/brooklyn-new-york-barclays-center-2027-02-28-7-pm/concert/18229435 | - |
| tm-meshuggah-2027-pittsburgh-1kaovp4oga2k8sn | meshuggah | verify (applied) | 18724655 | https://seatgeek.com/meshuggah-tickets/pittsburgh-pennsylvania-citizens-live-at-the-wylie-2027-02-28-7-pm/concert/18724655 | - |
| tm-intocable-2027-duluth-vvg1zz_pwe5ag0 | intocable | verify (applied) | 18780651 | https://seatgeek.com/intocable-tickets/duluth-georgia-gas-south-arena-2027-02-28-7-pm/concert/18780651 | - |
| tm-hans-zimmer-2027-quebec-1fg8vp17a7z7uce8 | hans-zimmer | verify (applied) | 18601958 | https://seatgeek.com/hans-zimmer-tickets/quebec-canada-videotron-centre-2027-02-28-7-30-pm/concert/18601958 | - |
| tm-air-supply-2027-winnipeg-1aozkftgkdfjy5c | air-supply | verify (applied) | 18593527 | https://seatgeek.com/air-supply-tickets/winnipeg-canada-canada-life-centre-2027-02-28-7-30-pm/concert/18593527 | - |
| tm-don-omar-2027-belmont-park-17gzv0g6u15uw7e | don-omar | verify (applied) | 18326568 | https://seatgeek.com/don-omar-tickets/elmont-new-york-ubs-arena-2027-02-28-8-pm/concert/18326568 | - |
| tm-backstreet-boys-2027-toronto-1avzz_kgkz7nuhj | backstreet-boys | verify (applied) | 18657844 | https://seatgeek.com/backstreet-boys-tickets/toronto-canada-rogers-centre-2027-02-28-8-pm/concert/18657844 | - |
| tm-cristian-castro-2027-cedar-park-g5diz_ak4-aew | cristian-castro | verify (applied) | 18091442 | https://seatgeek.com/cristian-castro-tickets/cedar-park-texas-h-e-b-center-at-cedar-park-2027-02-28-7-pm/concert/18091442 | - |
| tm-feid-2027-hartford-z7r9jz1aaad3z | feid | verify (applied) | 18746731 | https://seatgeek.com/feid-tickets/hartford-connecticut-peoplesbank-arena-2027-02-28-8-pm/concert/18746731 | - |
| tm-phoebe-bridgers-2027-oklahoma-city-z7r9jz1aaa8z9 | phoebe-bridgers | verify (applied) | 18760621 | https://seatgeek.com/phoebe-bridgers-tickets/oklahoma-city-oklahoma-paycom-center-2027-02-28-7-30-pm/concert/18760621 | - |
| tm-morat-2027-el-paso-vvg1yz_1xncffn | morat | verify (applied) | 18251588 | https://seatgeek.com/morat-tickets/el-paso-texas-don-haskins-center-2027-02-28-8-pm/concert/18251588 | - |
| tm-blondshell-2027-san-diego-vvg1iz_1wv8vq3 | blondshell | verify (applied) | 18251038 | https://seatgeek.com/blondshell-tickets/san-diego-california-the-observatory-north-park-2027-02-28-7-pm/concert/18251038 | - |
| tm-the-lemonheads-2027-san-juan-capistrano-rz7hnez1a4zzjn | the-lemonheads | verify (applied) | 18595328 | https://seatgeek.com/the-lemonheads-tickets/san-juan-capistrano-california-coach-house-capistrano-2027-02-28-7-pm/concert/18595328 | - |
| tm-yuridia-2027-san-diego-vvg1iz_3fqrwdv | yuridia | verify (applied) | 18570401 | https://seatgeek.com/yuridia-tickets/san-diego-california-viejas-arena-at-aztec-bowl-2027-02-28-8-pm/concert/18570401 | - |
| tm-santana-2027-san-francisco-g5vyz_puqx53g | santana | verify (applied) | 18784696 | https://seatgeek.com/santana-tickets/san-francisco-california-the-fillmore-san-francisco-2027-02-28-8-pm/concert/18784696 | - |
| tm-dropkick-murphys-2027-toronto-1a8zkfygkdujro2 | dropkick-murphys | verify (applied) | 18633557 | https://seatgeek.com/dropkick-murphys-tickets/toronto-canada-rebel-4-2027-03-01-7-pm/concert/18633557 | - |
| tm-gracie-abrams-2027-boston-vv177z_agkwp_mnl | gracie-abrams | verify (applied) | 18270560 | https://seatgeek.com/gracie-abrams-tickets/boston-massachusetts-td-garden-2027-03-01-8-pm/concert/18270560 | - |
| tm-mico-2027-birmingham-1aozk4fgkdswfqm | mico | verify (applied) | 18667195 | https://seatgeek.com/mico-tickets/birmingham-alabama-iron-city-2027-03-01-8-pm/concert/18667195 | - |
| tm-elevation-worship-2027-sacramento-g5vyz_38zvlqx | elevation-worship | verify (applied) | 18591315 | https://seatgeek.com/elevation-worship-tickets/sacramento-california-golden-1-center-2027-03-01-7-pm/concert/18591315 | - |
| tm-sylvan-esso-2027-del-mar-vvg1iz_g9535-x | sylvan-esso | verify (applied) | 18299170 | https://seatgeek.com/sylvan-esso-tickets/del-mar-california-the-sound-del-mar-2027-03-01-8-pm/concert/18299170 | - |
| tm-dropkick-murphys-2027-ottawa-16d7z_kj6g7s2ev | dropkick-murphys | verify (applied) | 18633558 | https://seatgeek.com/dropkick-murphys-tickets/ottawa-canada-history-ottawa-2027-03-02-7-pm/concert/18633558 | - |
| tm-nickelback-2027-atlanta-vvg1zz_f9i_ugh | nickelback | verify (applied) | 18664590 | https://seatgeek.com/nickelback-tickets/atlanta-georgia-state-farm-arena-1-2027-03-02-6-30-pm/concert/18664590 | - |
| tm-polyphia-2027-toronto-177zv0g6gmyx7u7 | polyphia | verify (applied) | 18312357 | https://seatgeek.com/polyphia-tickets/toronto-canada-the-theatre-at-great-canadian-casino-resort-toronto-2027-03-02-6-30-pm/concert/18312357 | - |
| tm-breaking-benjamin-2027-syracuse-k7vgf_4hgmiu3 | breaking-benjamin | verify (applied) | 18742726 | https://seatgeek.com/breaking-benjamin-tickets/syracuse-new-york-upstate-medical-university-arena-at-the-oncenter-war-memorial-2027-03-02-6-30-pm/concert/18742726 | - |
| tm-hans-zimmer-2027-hamilton-1a8zkfigkdxfojj | hans-zimmer | verify (applied) | 18601959 | https://seatgeek.com/hans-zimmer-tickets/hamilton-canada-td-coliseum-2027-03-02-7-30-pm/concert/18601959 | - |
| tm-greta-van-fleet-2027-detroit-vv17oz_kgkwt_pf2 | greta-van-fleet | verify (applied) | 18641967 | https://seatgeek.com/greta-van-fleet-tickets/detroit-michigan-little-caesars-arena-2027-03-02-7-pm/concert/18641967 | - |
| tm-def-leppard-2027-allentown-1ayzk4agkdyeyao | def-leppard | verify (applied) | 18662385 | https://seatgeek.com/def-leppard-tickets/allentown-pennsylvania-ppl-center-2027-03-02-7-pm/concert/18662385 | - |
| tm-meshuggah-2027-philadelphia-vv1aezk44gkd2msbd | meshuggah | verify (applied) | 18724657 | https://seatgeek.com/meshuggah-tickets/philadelphia-pennsylvania-the-met-philadelphia-2027-03-02-7-pm/concert/18724657 | - |
| tm-rod-stewart-2027-reading-vv17fz_kgks7life | rod-stewart | verify (applied) | 18652809 | https://seatgeek.com/rod-stewart-tickets/reading-pennsylvania-santander-arena-2027-03-02-7-30-pm/concert/18652809 | - |
| tm-gracie-abrams-2027-boston-vvg17z_5rug2cb | gracie-abrams | verify (applied) | 18270564 | https://seatgeek.com/gracie-abrams-tickets/boston-massachusetts-td-garden-2027-03-02-8-pm/concert/18270564 | - |
| tm-lukas-graham-2027-dallas-vvg1yz_kg_q-ih | lukas-graham | verify (applied) | 18618974 | https://seatgeek.com/lukas-graham-tickets/dallas-texas-the-echo-lounge-music-hall-2027-03-02-7-pm/concert/18618974 | - |
| tm-mico-2027-new-orleans-g5viz_f97lnal | mico | verify (applied) | 18666337 | https://seatgeek.com/mico-tickets/new-orleans-louisiana-house-of-blues-new-orleans-2027-03-02-7-pm/concert/18666337 | - |
| tm-phoebe-bridgers-2027-lincoln-z7r9jz1aaa8zb | phoebe-bridgers | verify (applied) | 18760620 | https://seatgeek.com/phoebe-bridgers-tickets/lincoln-nebraska-pinnacle-bank-arena-2027-03-02-7-30-pm/concert/18760620 | - |
| tm-the-neighbourhood-2027-denver-g5vzz_4qmz4qp | the-neighbourhood | verify (applied) | 18726902 | https://seatgeek.com/the-neighbourhood-tickets/denver-colorado-ball-arena-2027-03-02-7-pm/concert/18726902 | - |
| tm-sylvan-esso-2027-phoenix-17k8v0g6g3yxemg | sylvan-esso | verify (applied) | 18299174 | https://seatgeek.com/sylvan-esso-tickets/phoenix-arizona-the-van-buren-2027-03-02-8-pm/concert/18299174 | - |
| tm-blondshell-2027-los-angeles-vvg10z_1drttoa | blondshell | verify (applied) | 18251040 | https://seatgeek.com/blondshell-tickets/los-angeles-california-the-wiltern-2027-03-02-7-pm/concert/18251040 | - |
| tm-elevation-worship-2027-oakland-g5vyz_3npydie | elevation-worship | verify (applied) | 18590093 | https://seatgeek.com/elevation-worship-tickets/oakland-california-oakland-arena-2027-03-02-7-pm/concert/18590093 | - |
| tm-valley-2027-los-angeles-vv1aazkf-gkdqrhdg | valley | verify (applied) | 18606549 | https://seatgeek.com/valley-tickets/los-angeles-california-the-bellwether-2027-03-02-8-pm/concert/18606549 | - |
| tm-polyphia-2027-montreal-17g8v0g6gnmzpef | polyphia | verify (applied) | 18312356 | https://seatgeek.com/polyphia-tickets/montreal-canada-l-olympia-olympia-theatre-2027-03-03-6-30-pm/concert/18312356 | - |
| tm-breaking-benjamin-2027-albany-k7vgf_4lulxcj | breaking-benjamin | verify (applied) | 18742730 | https://seatgeek.com/breaking-benjamin-tickets/albany-new-york-mvp-arena-2027-03-03-6-30-pm/concert/18742730 | - |
| tm-dropkick-murphys-2027-quebec-1aszkfzbgfozegk | dropkick-murphys | verify (applied) | 18633560 | https://seatgeek.com/dropkick-murphys-tickets/quebec-city-canada-theatre-capitole-2027-03-03-7-pm/concert/18633560 | - |
| tm-don-omar-2027-newark-vvg1fz_u5xkezy | don-omar | verify (applied) | 18325178 | https://seatgeek.com/don-omar-tickets/newark-new-jersey-prudential-center-2027-03-03-8-pm/concert/18325178 | - |
| tm-hans-zimmer-2027-detroit-vv17oz_3gky-owzw | hans-zimmer | verify (applied) | 18601918 | https://seatgeek.com/hans-zimmer-tickets/detroit-michigan-little-caesars-arena-2027-03-03-7-30-pm/concert/18601918 | - |
| tm-blue-october-2027-boise-g5vzz_1rcvq7p | blue-october | verify (applied) | 18238525 | https://seatgeek.com/blue-october-tickets/boise-idaho-knitting-factory-concert-house-boise-2027-03-03-8-pm/concert/18238525 | - |
| tm-valley-2027-phoenix-z7r9jz1aavzfg | valley | verify (applied) | 18762616 | https://seatgeek.com/valley-tickets/phoenix-arizona-crescent-ballroom-2027-03-03-8-pm/concert/18762616 | - |
| tm-chelsea-cutler-2027-phoenix-16v0z_koag7ux58 | chelsea-cutler | verify (applied) | 18639202 | https://seatgeek.com/chelsea-cutler-tickets/phoenix-arizona-the-van-buren-2027-03-03-8-pm/concert/18639202 | - |
| tm-elevation-worship-2027-anaheim-vv16azkfivpza5vug5 | elevation-worship | verify (applied) | 18590108 | https://seatgeek.com/elevation-worship-tickets/anaheim-california-honda-center-2027-03-03-7-pm/concert/18590108 | - |
| tm-blondshell-2027-san-francisco-g5vyz_1m0mwvc | blondshell | verify (applied) | 18251037 | https://seatgeek.com/blondshell-tickets/san-francisco-california-castro-theatre-2027-03-03-8-pm/concert/18251037 | - |
| tm-needtobreathe-2027-brooklyn-k7vgf_kxvnxba | needtobreathe | verify (applied) | 18621542 | https://seatgeek.com/needtobreathe-tickets/brooklyn-new-york-brooklyn-paramount-2027-03-04-6-pm/concert/18621542 | - |
| tm-staind-2027-manchester-vv177z_kgkbyj0rc | staind | verify (applied) | 18654539 | https://seatgeek.com/staind-tickets/manchester-new-hampshire-snhu-arena-2027-03-04-6-pm/concert/18654539 | - |
| tm-nickelback-2027-raleigh-g5evz_fh5odfi | nickelback | verify (applied) | 18664594 | https://seatgeek.com/nickelback-tickets/raleigh-north-carolina-lenovo-center-2027-03-04-6-30-pm/concert/18664594 | - |
| tm-tobymac-2027-toledo-vv1afzkf_gkeg66aj | tobymac | verify (applied) | 18542960 | https://seatgeek.com/tobymac-tickets/toledo-ohio-huntington-center-2027-03-04-7-pm/concert/18542960 | - |
| tm-dropkick-murphys-2027-quebec-1aszkfzbgoozeg5 | dropkick-murphys | verify (applied) | 18633563 | https://seatgeek.com/dropkick-murphys-tickets/quebec-city-canada-theatre-capitole-2027-03-04-7-pm/concert/18633563 | - |
| tm-gracie-abrams-2027-washington-1avfz_agksfejeq | gracie-abrams | verify (applied) | 18270566 | https://seatgeek.com/gracie-abrams-tickets/washington-district-of-columbia-capital-one-arena-2027-03-04-8-pm/concert/18270566 | - |
| tm-don-omar-2027-baltimore-17a8v0g6ukar9g1 | don-omar | verify (applied) | 18325129 | https://seatgeek.com/don-omar-tickets/baltimore-maryland-cfg-bank-arena-2027-03-04-8-pm/concert/18325129 | - |
| tm-lukas-graham-2027-atlanta-vvg1zz_kgj9z2e | lukas-graham | verify (applied) | 18617906 | https://seatgeek.com/lukas-graham-tickets/atlanta-georgia-buckhead-theatre-2027-03-04-8-pm/concert/18617906 | - |
| tm-rod-stewart-2027-niagara-falls-16vzzbmcag7m0q9 | rod-stewart | verify (applied) | 18424719 | https://seatgeek.com/rod-stewart-tickets/niagara-falls-canada-olg-stage-at-fallsview-casino-2027-03-04-8-pm/concert/18424719 | - |
| tm-feid-2027-brooklyn-1ayzk4tgkdul9aj | feid | verify (applied) | 18758824 | https://seatgeek.com/feid-tickets/brooklyn-new-york-barclays-center-2027-03-04-8-pm/concert/18758824 | - |
| tm-phoebe-bridgers-2027-milwaukee-vv1kjz_pjpg7y3tm | phoebe-bridgers | verify (applied) | 18760629 | https://seatgeek.com/phoebe-bridgers-tickets/milwaukee-wisconsin-fiserv-forum-2027-03-04-7-30-pm/concert/18760629 | - |
| tm-flans-2027-denver-g5vzz_kk90pao | flans | verify (applied) | 18612819 | https://seatgeek.com/flans-tickets/denver-colorado-paramount-theatre-co-2027-03-04-8-pm/concert/18612819 | - |
| tm-grace-potter-2027-tucson-1a_zk4jgkdj3ibg | grace-potter | verify (applied) | 18755548 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/tucson-arizona-rialto-theatre-2027-03-04-8-pm/concert/18755548 | - |
| tm-the-lemonheads-2027-los-angeles-vv1ke8vp13ga5mfmw | the-lemonheads | verify (applied) | 18594474 | https://seatgeek.com/the-lemonheads-tickets/los-angeles-california-teragram-ballroom-2027-03-04-7-30-pm/concert/18594474 | - |
| tm-dylan-scott-2027-kennewick-vvg1hz_3ngdpch | dylan-scott | verify (applied) | 18600761 | https://seatgeek.com/dylan-scott-tickets/kennewick-washington-toyota-center-wa-2027-03-04-7-30-pm/concert/18600761 | - |
| tm-chelsea-cutler-2027-los-angeles-vv1aazkfzgkdgncya | chelsea-cutler | verify (applied) | 18639203 | https://seatgeek.com/chelsea-cutler-tickets/los-angeles-california-the-bellwether-2027-03-04-8-pm/concert/18639203 | - |
| tm-sting-2027-las-vegas-1ayzk4agkecv9ix | sting | verify (applied) | 18674616 | https://seatgeek.com/sting-tickets/las-vegas-nevada-the-colosseum-at-caesars-palace-2027-03-04-8-pm/concert/18674616 | - |
| tm-metallica-2027-las-vegas-1a9zko-gke0butu | metallica | verify (applied) | 18111112 | https://seatgeek.com/metallica-tickets/las-vegas-nevada-sphere-2027-03-04-8-30-pm/concert/18111112 | - |
| tm-lukas-graham-2027-tampa-vvg1vz_kpwcutv | lukas-graham | verify (applied) | 18617618 | https://seatgeek.com/lukas-graham-tickets/tampa-florida-the-ritz-ybor-2027-03-05-6-pm/concert/18617618 | - |
| tm-breaking-benjamin-2027-hershey-vv1aezk49gkesrlhe | breaking-benjamin | verify (applied) | 18742738 | https://seatgeek.com/breaking-benjamin-tickets/hershey-pennsylvania-giant-center-2027-03-05-6-30-pm/concert/18742738 | - |
| tm-tobymac-2027-fishers-vv1aazkf4gkdkqmmm | tobymac | verify (applied) | 18544030 | https://seatgeek.com/tobymac-tickets/fishers-indiana-fishers-event-center-2027-03-05-7-pm/concert/18544030 | - |
| tm-needtobreathe-2027-boston-vv177z_3gkiozdvt | needtobreathe | verify (applied) | 18621543 | https://seatgeek.com/needtobreathe-tickets/boston-massachusetts-mgm-music-hall-at-fenway-2027-03-05-7-pm/concert/18621543 | - |
| tm-daughtry-2027-charleston-g5evz_keoc7ae | daughtry | verify (applied) | 18632937 | https://seatgeek.com/daughtry-tickets/charleston-south-carolina-charleston-music-hall-2027-03-05-7-pm/concert/18632937 | - |
| tm-greta-van-fleet-2027-boston-vv177z_kgknm09yr | greta-van-fleet | verify (applied) | 18641971 | https://seatgeek.com/greta-van-fleet-tickets/boston-massachusetts-td-garden-2027-03-05-7-pm/concert/18641971 | - |
| tm-def-leppard-2027-montreal-1aszk4agkdf99bi | def-leppard | verify (applied) | 18662455 | https://seatgeek.com/def-leppard-tickets/montreal-canada-centre-bell-2027-03-05-7-pm/concert/18662455 | - |
| tm-dropkick-murphys-2027-montreal-1aszkfugkdv84mc | dropkick-murphys | verify (applied) | 18633565 | https://seatgeek.com/dropkick-murphys-tickets/montreal-canada-l-olympia-olympia-theatre-2027-03-05-7-pm/concert/18633565 | - |
| tm-polyphia-2027-philadelphia-vvg1fz_gn-cuhm | polyphia | verify (applied) | 18312344 | https://seatgeek.com/polyphia-tickets/philadelphia-pennsylvania-the-fillmore-philadelphia-2027-03-05-7-30-pm/concert/18312344 | - |
| tm-gracie-abrams-2027-washington-17a8v0g65r4j5jx | gracie-abrams | verify (applied) | 18270567 | https://seatgeek.com/gracie-abrams-tickets/washington-district-of-columbia-capital-one-arena-2027-03-05-8-pm/concert/18270567 | - |
| tm-yacht-rock-revue-2027-atlantic-city-vv1aezkfsgkeedrng | yacht-rock-revue | verify (applied) | 18612640 | https://seatgeek.com/yacht-rock-revue-tickets/atlantic-city-new-jersey-hard-rock-live-at-etess-arena-2027-03-05-8-pm/concert/18612640 | - |
| tm-backstreet-boys-2027-toronto-1k7zvpotga1oqed | backstreet-boys | verify (applied) | 18665148 | https://seatgeek.com/backstreet-boys-tickets/toronto-canada-rogers-centre-2027-03-05-8-pm/concert/18665148 | - |
| tm-remi-wolf-2027-toronto-1a8zk46gkdlbbff | remi-wolf | verify (applied) | 18664754 | https://seatgeek.com/remi-wolf-tickets/toronto-canada-massey-hall-2027-03-05-8-pm/concert/18664754 | - |
| tm-hans-zimmer-2027-chicago-vv178z_3gkta7u7g | hans-zimmer | verify (applied) | 18601929 | https://seatgeek.com/hans-zimmer-tickets/chicago-illinois-united-center-2027-03-05-7-30-pm/concert/18601929 | - |
| tm-morat-2027-rosemont-vvg18z_1rgckw0 | morat | verify (applied) | 18252137 | https://seatgeek.com/morat-tickets/rosemont-illinois-rosemont-theatre-2027-03-05-8-pm/concert/18252137 | - |
| tm-valley-2027-salt-lake-city-g5vzz_3bnvu2b | valley | verify (applied) | 18606235 | https://seatgeek.com/valley-tickets/salt-lake-city-utah-the-depot-salt-lake-city-2027-03-05-7-pm/concert/18606235 | - |
| tm-flans-2027-kansas-city-z7r9jz1aaevrv | flans | verify (applied) | 18870933 | https://seatgeek.com/flans-tickets/kansas-city-missouri-the-midland-theatre-mo-2027-03-05-8-pm/concert/18870933 | - |
| tm-air-supply-2027-rama-1avzz_3gkn3a6sv | air-supply | verify (applied) | 18618284 | https://seatgeek.com/air-supply-tickets/rama-canada-casino-rama-resort-2027-03-05-9-pm/concert/18618284 | - |
| tm-chelsea-cutler-2027-san-diego-vvg1iz_ks1c6a3 | chelsea-cutler | verify (applied) | 18639204 | https://seatgeek.com/chelsea-cutler-tickets/san-diego-california-the-observatory-north-park-2027-03-05-7-pm/concert/18639204 | - |
| tm-elevation-worship-2027-san-diego-vvg1iz_37k-njg | elevation-worship | verify (applied) | 18590214 | https://seatgeek.com/elevation-worship-tickets/san-diego-california-viejas-arena-at-aztec-bowl-2027-03-05-7-pm/concert/18590214 | - |
| tm-fantasia-2027-ontario-vv1aazkfzgketkqbz | fantasia | unverify (applied) | - | - | stored URL failed: SeatGeek /events/18629502 returned HTTP 404 (listing confirmed gone); previously verified record no longer matches |
| tm-intocable-2027-fresno-g5vyz_pmjs49u | intocable | verify (applied) | 18780589 | https://seatgeek.com/intocable-tickets/fresno-california-save-mart-center-2027-03-05-8-pm/concert/18780589 | - |
| tm-staind-2027-baltimore-11a8vpokayf8vu | staind | verify (applied) | 18654540 | https://seatgeek.com/staind-tickets/baltimore-maryland-cfg-bank-arena-2027-03-06-6-pm/concert/18654540 | - |
| tm-nickelback-2027-newark-vv1kfz_fj7g7twmf | nickelback | verify (applied) | 18664595 | https://seatgeek.com/nickelback-tickets/newark-new-jersey-prudential-center-2027-03-06-6-30-pm/concert/18664595 | - |
| tm-polyphia-2027-brooklyn-k7vgf_gsymxmt | polyphia | verify (applied) | 18312312 | https://seatgeek.com/polyphia-tickets/brooklyn-new-york-brooklyn-paramount-2027-03-06-7-30-pm/concert/18312312 | - |
| tm-breaking-benjamin-2027-charleston-1apzk49gkerktjo | breaking-benjamin | verify (applied) | 18742752 | https://seatgeek.com/breaking-benjamin-tickets/charleston-west-virginia-charleston-coliseum-convention-center-2027-03-06-6-30-pm/concert/18742752 | - |
| tm-needtobreathe-2027-washington-1a4zkfggkdjqhau | needtobreathe | verify (applied) | 18621547 | https://seatgeek.com/needtobreathe-tickets/washington-district-of-columbia-the-anthem-dc-2027-03-06-7-pm/concert/18621547 | - |
| tm-greta-van-fleet-2027-albany-k7vgf_kbmaa9o | greta-van-fleet | verify (applied) | 18641972 | https://seatgeek.com/greta-van-fleet-tickets/albany-new-york-mvp-arena-2027-03-06-7-pm/concert/18641972 | - |
| tm-theory-of-a-deadman-2027-moncton-16d7z_31_g7xauw | theory-of-a-deadman | verify (applied) | 18570536 | https://seatgeek.com/theory-of-a-deadman-tickets/moncton-canada-molson-canadian-centre-at-casino-new-brunswick-2027-03-06-8-pm/concert/18570536 | - |
| tm-phoebe-bridgers-2027-grand-rapids-z7r9jz1aaa8z_ | phoebe-bridgers | verify (applied) | 18760631 | https://seatgeek.com/phoebe-bridgers-tickets/grand-rapids-michigan-van-andel-arena-2027-03-06-7-30-pm/concert/18760631 | - |
| tm-michelle-branch-2027-dallas-vvg1yz_8by9itm | michelle-branch | verify (applied) | 18508827 | https://seatgeek.com/michelle-branch-tickets/dallas-texas-house-of-blues-dallas-2027-03-06-7-pm/concert/18508827 | - |
| tm-yacht-rock-revue-2027-bethlehem-vv17fz_3gkblhlrj | yacht-rock-revue | verify (applied) | 18612951 | https://seatgeek.com/yacht-rock-revue-tickets/bethlehem-pennsylvania-wind-creek-event-center-2027-03-06-8-pm/concert/18612951 | - |
| tm-daughtry-2027-nashville-g5viz_khosea- | daughtry | verify (applied) | 18632939 | https://seatgeek.com/daughtry-tickets/nashville-tennessee-the-truth-nashville-2027-03-06-7-pm/concert/18632939 | - |
| tm-backstreet-boys-2027-toronto-1k7zvpotga14bio | backstreet-boys | verify (applied) | 18665150 | https://seatgeek.com/backstreet-boys-tickets/toronto-canada-rogers-centre-2027-03-06-8-pm/concert/18665150 | - |
| tm-rod-stewart-2027-atlantic-city-vv1aezk49gkddvprj | rod-stewart | verify (applied) | 18725794 | https://seatgeek.com/rod-stewart-tickets/atlantic-city-new-jersey-hard-rock-live-at-etess-arena-2027-03-06-8-pm/concert/18725794 | - |
| tm-remi-wolf-2027-toronto-1a8zk46gkdlbzfe | remi-wolf | verify (applied) | 18693184 | https://seatgeek.com/remi-wolf-tickets/toronto-canada-massey-hall-2027-03-06-8-pm/concert/18693184 | - |
| tm-air-supply-2027-toronto-1avzz_3gkws1scj | air-supply | verify (applied) | 18594770 | https://seatgeek.com/air-supply-tickets/toronto-canada-the-theatre-at-great-canadian-casino-resort-toronto-2027-03-06-8-pm/concert/18594770 | - |
| tm-blondshell-2027-vancouver-16ozkfzopzauakea | blondshell | verify (applied) | 18633501 | https://seatgeek.com/blondshell-tickets/vancouver-canada-commodore-ballroom-2027-03-06-6-30-pm/concert/18633501 | - |
| tm-don-omar-2027-fort-worth-vvg1yz_u1_ouro | don-omar | verify (applied) | 18326519 | https://seatgeek.com/don-omar-tickets/fort-worth-texas-dickies-arena-2027-03-06-8-pm/concert/18326519 | - |
| tm-alan-walker-2027-los-angeles-vvg1iz_3n0r6vh | alan-walker | verify (applied) | 18591776 | https://seatgeek.com/alan-walker-tickets/los-angeles-california-the-torch-at-la-coliseum-2027-03-06-6-pm/concert/18591776 | - |
| tm-elevation-worship-2027-phoenix-1a_zkf0gkdcjit6 | elevation-worship | verify (applied) | 18590079 | https://seatgeek.com/elevation-worship-tickets/phoenix-arizona-mortgage-matchup-center-2027-03-06-7-pm/concert/18590079 | - |
| tm-jason-aldean-2027-durant-vvg1yz_4wtfp_q | jason-aldean | verify (applied) | 18781160 | https://seatgeek.com/jason-aldean-tickets/durant-oklahoma-choctaw-grand-theater-2027-03-06-8-pm/concert/18781160 | - |
| tm-grace-potter-2027-las-vegas-1a9zk4jgken85tq | grace-potter | verify (applied) | 18755550 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/las-vegas-nevada-the-stage-at-zouk-2027-03-06-7-30-pm/concert/18755550 | - |
| tm-fantasia-2027-oakland-g5vyz_krz5jaf | fantasia | verify (applied) | 18629244 | https://seatgeek.com/fantasia-tickets/oakland-california-oakland-arena-2027-03-06-8-pm/concert/18629244 | - |
| tm-sting-2027-las-vegas-1ayzk4agkecemih | sting | verify (applied) | 18674617 | https://seatgeek.com/sting-tickets/las-vegas-nevada-the-colosseum-at-caesars-palace-2027-03-06-8-pm/concert/18674617 | - |
| tm-intocable-2027-inglewood-vv170z_pgkrollqf | intocable | verify (applied) | 18782990 | https://seatgeek.com/intocable-tickets/inglewood-california-intuit-dome-2027-03-06-8-pm/concert/18782990 | - |
| tm-metallica-2027-las-vegas-1a9zko-gkepzm6w | metallica | verify (applied) | 18111114 | https://seatgeek.com/metallica-tickets/las-vegas-nevada-sphere-2027-03-06-8-30-pm/concert/18111114 | - |
| tm-tobymac-2027-grand-rapids-vv1afzkfbgkdx_n_v | tobymac | verify (applied) | 18542761 | https://seatgeek.com/tobymac-tickets/grand-rapids-michigan-van-andel-arena-2027-03-07-6-30-pm/concert/18542761 | - |
| tm-dinosaur-jr-2027-toronto-1a8zkf4gkdtrlfj | dinosaur-jr | verify (applied) | 18540457 | https://seatgeek.com/dinosaur-jr-tickets/toronto-canada-the-danforth-music-hall-2027-03-07-7-pm/concert/18540457 | - |
| tm-needtobreathe-2027-pittsburgh-1apzkfggkd9zzsh | needtobreathe | verify (applied) | 18621548 | https://seatgeek.com/needtobreathe-tickets/pittsburgh-pennsylvania-citizens-live-at-the-wylie-2027-03-07-7-pm/concert/18621548 | - |
| tm-daughtry-2027-atlanta-vvg1zz_klwyfxu | daughtry | verify (applied) | 18632941 | https://seatgeek.com/daughtry-tickets/atlanta-georgia-the-tabernacle-atlanta-2027-03-07-7-pm/concert/18632941 | - |
| tm-def-leppard-2027-detroit-vv1afzk4egkelpgxa | def-leppard | verify (applied) | 18662384 | https://seatgeek.com/def-leppard-tickets/detroit-michigan-little-caesars-arena-2027-03-07-7-pm/concert/18662384 | - |
| tm-air-supply-2027-windsor-1avzz_3gki_rnez | air-supply | verify (applied) | 18593816 | https://seatgeek.com/air-supply-tickets/windsor-canada-the-colosseum-at-caesars-windsor-2027-03-07-7-pm/concert/18593816 | - |
| tm-hans-zimmer-2027-cincinnati-1avbz_3gkbx_fb1 | hans-zimmer | verify (applied) | 18601930 | https://seatgeek.com/hans-zimmer-tickets/cincinnati-ohio-heritage-bank-center-2027-03-07-7-30-pm/concert/18601930 | - |
| tm-polyphia-2027-boston-vvg17z_ge-9vq3 | polyphia | verify (applied) | 18312334 | https://seatgeek.com/polyphia-tickets/boston-massachusetts-mgm-music-hall-at-fenway-2027-03-07-7-30-pm/concert/18312334 | - |
| tm-phoebe-bridgers-2027-cleveland-z7r9jz1aaa8zo | phoebe-bridgers | verify (applied) | 18744825 | https://seatgeek.com/phoebe-bridgers-tickets/cleveland-ohio-rocket-arena-2027-03-07-7-30-pm/concert/18744825 | - |
| tm-hannah-harper-2027-richmond-z7r9jz1aaa_qa | hannah-harper | verify (applied) | 18773760 | https://seatgeek.com/hannah-harper-tickets/richmond-virginia-carpenter-theatre-at-dominion-energy-center-2027-03-07-8-pm/concert/18773760 | - |
| tm-morat-2027-boston-vvg17z_1b5nnhl | morat | verify (applied) | 18251537 | https://seatgeek.com/morat-tickets/boston-massachusetts-agganis-arena-2027-03-07-8-pm/concert/18251537 | - |
| tm-michelle-branch-2027-houston-g5diz_8jaig6j | michelle-branch | verify (applied) | 18508828 | https://seatgeek.com/michelle-branch-tickets/houston-texas-house-of-blues-houston-2027-03-07-7-pm/concert/18508828 | - |
| tm-lukas-graham-2027-charlotte-g5evz_kpbekzf | lukas-graham | verify (applied) | 18617859 | https://seatgeek.com/lukas-graham-tickets/charlotte-north-carolina-the-fillmore-charlotte-2027-03-07-8-pm/concert/18617859 | - |
| tm-jay-wheeler-2027-estero-vvg1vz9zkibwmk | jay-wheeler | verify (applied) | 18649623 | https://seatgeek.com/jay-wheeler-tickets/estero-florida-hertz-arena-2027-03-07-8-pm/concert/18649623 | - |
| tm-backstreet-boys-2027-toronto-1a8zk4agkeehx1f | backstreet-boys | verify (applied) | 18674614 | https://seatgeek.com/backstreet-boys-tickets/toronto-canada-rogers-centre-2027-03-07-8-pm/concert/18674614 | - |
| tm-the-neighbourhood-2027-dallas-vvg1yz_4no500h | the-neighbourhood | verify (applied) | 18726900 | https://seatgeek.com/the-neighbourhood-tickets/dallas-texas-american-airlines-center-2027-03-07-7-pm/concert/18726900 | - |
| tm-don-omar-2027-austin-g5diz_u3mkhzt | don-omar | verify (applied) | 18326567 | https://seatgeek.com/don-omar-tickets/austin-texas-moody-center-atx-2027-03-07-8-pm/concert/18326567 | - |
| tm-grace-potter-2027-phoenix-1a_zk4jgkdkzmdr | grace-potter | verify (applied) | 18755552 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/phoenix-arizona-the-van-buren-2027-03-07-7-30-pm/concert/18755552 | - |
| tm-elevation-worship-2027-inglewood-vv1aazkfigkdewunn | elevation-worship | verify (applied) | 18590126 | https://seatgeek.com/elevation-worship-tickets/inglewood-california-kia-forum-2027-03-07-7-pm/concert/18590126 | - |
| tm-sting-2027-las-vegas-1ayzk4agkec79cl | sting | verify (applied) | 18674618 | https://seatgeek.com/sting-tickets/las-vegas-nevada-the-colosseum-at-caesars-palace-2027-03-07-8-pm/concert/18674618 | - |
| tm-the-lemonheads-2027-san-francisco-g5vyz_3niolho | the-lemonheads | verify (applied) | 18594148 | https://seatgeek.com/the-lemonheads-tickets/san-francisco-california-august-hall-2027-03-07-8-30-pm/concert/18594148 | - |
| tm-staind-2027-pittsburgh-1avbz_kgkdoccp7 | staind | verify (applied) | 18654543 | https://seatgeek.com/staind-tickets/pittsburgh-pennsylvania-ppg-paints-arena-2027-03-08-6-pm/concert/18654543 | - |
| tm-nickelback-2027-washington-16vfz_ffeg7mdpa | nickelback | verify (applied) | 18664598 | https://seatgeek.com/nickelback-tickets/washington-district-of-columbia-capital-one-arena-2027-03-08-6-30-pm/concert/18664598 | - |
| tm-breaking-benjamin-2027-greenville-g5evz_4bqa6if | breaking-benjamin | verify (applied) | 18742754 | https://seatgeek.com/breaking-benjamin-tickets/greenville-south-carolina-bon-secours-wellness-arena-2027-03-08-6-30-pm/concert/18742754 | - |
| tm-greta-van-fleet-2027-brooklyn-1adzz_kgkljmams | greta-van-fleet | verify (applied) | 18641973 | https://seatgeek.com/greta-van-fleet-tickets/brooklyn-new-york-barclays-center-2027-03-08-7-pm/concert/18641973 | - |
| tm-dropkick-murphys-2027-wilmington-vv1aezkfmgkexqysz | dropkick-murphys | verify (applied) | 18633568 | https://seatgeek.com/dropkick-murphys-tickets/wilmington-delaware-the-queen-wilmington-2027-03-08-7-pm/concert/18633568 | - |
| tm-gracie-abrams-2027-montreal-17g8v0g65th0d1g | gracie-abrams | verify (applied) | 18270568 | https://seatgeek.com/gracie-abrams-tickets/montreal-canada-centre-bell-2027-03-08-8-pm/concert/18270568 | - |
| tm-rod-stewart-2027-savannah-vvg1zz_kexgebo | rod-stewart | verify (applied) | 18611010 | https://seatgeek.com/rod-stewart-tickets/savannah-georgia-enmarket-arena-2027-03-08-8-pm/concert/18611010 | - |
| tm-theory-of-a-deadman-2027-quebec-1aszkf04if8zegk | theory-of-a-deadman | verify (applied) | 18570535 | https://seatgeek.com/theory-of-a-deadman-tickets/quebec-city-canada-theatre-capitole-2027-03-08-8-pm/concert/18570535 | - |
| tm-staind-2027-reading-vv1aezk4vgkeshnyh | staind | verify (applied) | 18654544 | https://seatgeek.com/staind-tickets/reading-pennsylvania-santander-arena-2027-03-09-6-pm/concert/18654544 | - |
| tm-breaking-benjamin-2027-savannah-vvg1zz_4hoixed | breaking-benjamin | verify (applied) | 18742756 | https://seatgeek.com/breaking-benjamin-tickets/savannah-georgia-enmarket-arena-2027-03-09-6-30-pm/concert/18742756 | - |
| tm-needtobreathe-2027-durham-g5evz_khc4kmz | needtobreathe | verify (applied) | 18621551 | https://seatgeek.com/needtobreathe-tickets/durham-north-carolina-dpac-durham-performing-arts-center-2027-03-09-7-pm/concert/18621551 | - |
| tm-def-leppard-2027-toronto-1a8zk4egkdrqf1w | def-leppard | verify (applied) | 18662456 | https://seatgeek.com/def-leppard-tickets/toronto-canada-scotiabank-arena-2027-03-09-7-pm/concert/18662456 | - |
| tm-hans-zimmer-2027-charlotte-g5evz_3h3lwh3 | hans-zimmer | verify (applied) | 18601932 | https://seatgeek.com/hans-zimmer-tickets/charlotte-north-carolina-spectrum-center-charlotte-2027-03-09-7-30-pm/concert/18601932 | - |
| tm-polyphia-2027-washington-17a8v0g6gmr0lc4 | polyphia | verify (applied) | 18312337 | https://seatgeek.com/polyphia-tickets/washington-district-of-columbia-echostage-2027-03-09-7-30-pm/concert/18312337 | - |
| tm-phoebe-bridgers-2027-raleigh-g5evz_pekwioi | phoebe-bridgers | verify (applied) | 18760632 | https://seatgeek.com/phoebe-bridgers-tickets/raleigh-north-carolina-lenovo-center-2027-03-09-7-30-pm/concert/18760632 | - |
| tm-gracie-abrams-2027-montreal-17g8v0g65thpd1k | gracie-abrams | verify (applied) | 18270572 | https://seatgeek.com/gracie-abrams-tickets/montreal-canada-centre-bell-2027-03-09-8-pm/concert/18270572 | - |
| tm-sylvan-esso-2027-dallas-vvg1yz_g8bdfye | sylvan-esso | verify (applied) | 18299179 | https://seatgeek.com/sylvan-esso-tickets/dallas-texas-house-of-blues-dallas-2027-03-09-7-pm/concert/18299179 | - |
| tm-mico-2027-indianapolis-vv1aazk4kgkenppel | mico | verify (applied) | 18666757 | https://seatgeek.com/mico-tickets/indianapolis-indiana-the-deluxe-at-old-national-centre-2027-03-09-8-pm/concert/18666757 | - |
| tm-theory-of-a-deadman-2027-montreal-1aszkfxgkerzpy6 | theory-of-a-deadman | verify (applied) | 18570537 | https://seatgeek.com/theory-of-a-deadman-tickets/montreal-canada-mtelus-2027-03-09-8-pm/concert/18570537 | - |
| tm-lukas-graham-2027-silver-spring-1a4zkfwgkdu1_zg | lukas-graham | verify (applied) | 18618370 | https://seatgeek.com/lukas-graham-tickets/silver-spring-maryland-the-fillmore-silver-spring-2027-03-09-8-30-pm/concert/18618370 | - |
| tm-vnv-nation-2027-nashville-rz7hnez1affnz0 | vnv-nation | verify (applied) | 18659523 | https://seatgeek.com/vnv-nation-tickets/nashville-tennessee-exit-in-2027-03-09-8-pm/concert/18659523 | - |
| tm-remi-wolf-2027-chicago-vv1a7zk4fgkdb7-a0 | remi-wolf | verify (applied) | 18664766 | https://seatgeek.com/remi-wolf-tickets/chicago-illinois-the-salt-shed-indoors-2027-03-09-8-pm/concert/18664766 | - |
| tm-polyphia-2027-raleigh-g5evz_oemqprp | polyphia | verify (applied) | 18312346 | https://seatgeek.com/polyphia-tickets/raleigh-north-carolina-the-ritz-raleigh-2027-03-10-5-30-pm/concert/18312346 | - |
| tm-staind-2027-huntington-1kaovp8iga2ivff | staind | verify (applied) | 18654510 | https://seatgeek.com/staind-tickets/huntington-west-virginia-marshall-health-network-arena-2027-03-10-6-pm/concert/18654510 | - |
| tm-nickelback-2027-boston-vv1avzk4egkdzjayi | nickelback | verify (applied) | 18664600 | https://seatgeek.com/nickelback-tickets/boston-massachusetts-td-garden-2027-03-10-6-30-pm/concert/18664600 | - |
| tm-lukas-graham-2027-new-york-k7vgf_kq-e_yf | lukas-graham | verify (applied) | 18618105 | https://seatgeek.com/lukas-graham-tickets/new-york-new-york-irving-plaza-2027-03-10-7-pm/concert/18618105 | - |
| tm-greta-van-fleet-2027-philadelphia-1adzz_kgkv_zy6y | greta-van-fleet | verify (applied) | 18641974 | https://seatgeek.com/greta-van-fleet-tickets/philadelphia-pennsylvania-xfinity-mobile-arena-2027-03-10-7-pm/concert/18641974 | - |
| tm-phoebe-bridgers-2027-baltimore-1a4zk4jgkdbmyfh | phoebe-bridgers | verify (applied) | 18760637 | https://seatgeek.com/phoebe-bridgers-tickets/baltimore-maryland-cfg-bank-arena-2027-03-10-7-30-pm/concert/18760637 | - |
| tm-don-omar-2027-tampa-vvg1vz_uc-buha | don-omar | verify (applied) | 18325141 | https://seatgeek.com/don-omar-tickets/tampa-florida-benchmark-international-arena-2027-03-10-8-pm/concert/18325141 | - |
| tm-missio-2027-carrboro-z7r9jz1aazivn | missio | verify (applied) | 18844966 | https://seatgeek.com/missio-tickets/carrboro-north-carolina-cat-s-cradle-carrboro-2027-03-10-8-pm/concert/18844966 | - |
| tm-rod-stewart-2027-biloxi-g5viz_kjgqiyx | rod-stewart | verify (applied) | 18626760 | https://seatgeek.com/rod-stewart-tickets/biloxi-mississippi-mississippi-coast-coliseum-2027-03-10-7-30-pm/concert/18626760 | - |
| tm-jhene-aiko-2027-saint-louis-vv17bz_pgkmdcqlf | jhene-aiko | verify (applied) | 18783861 | https://seatgeek.com/jhene-aiko-tickets/saint-louis-missouri-enterprise-center-2027-03-10-7-30-pm/concert/18783861 | - |
| tm-valley-2027-nashville-g5viz_3rrquu4 | valley | verify (applied) | 18606526 | https://seatgeek.com/valley-tickets/nashville-tennessee-brooklyn-bowl-nashville-2027-03-10-8-pm/concert/18606526 | - |
| tm-remi-wolf-2027-chicago-vv1a7zk4fgkdbs-1k | remi-wolf | verify (applied) | 18692433 | https://seatgeek.com/remi-wolf-tickets/chicago-illinois-the-salt-shed-indoors-2027-03-10-8-pm/concert/18692433 | - |
| tm-chelsea-cutler-2027-boise-g5vzz_ksxzvbs | chelsea-cutler | verify (applied) | 18639212 | https://seatgeek.com/chelsea-cutler-tickets/boise-idaho-knitting-factory-concert-house-boise-2027-03-10-7-pm/concert/18639212 | - |
| tm-foreigner-2027-las-vegas-1avjz_kgkurynka | foreigner | verify (applied) | 18723998 | https://seatgeek.com/foreigner-tickets/las-vegas-nevada-venetian-theatre-at-the-venetian-resort-2027-03-10-8-pm/concert/18723998 | - |
| tm-sting-2027-las-vegas-1ayzk4agkecamcg | sting | verify (applied) | 18674619 | https://seatgeek.com/sting-tickets/las-vegas-nevada-the-colosseum-at-caesars-palace-2027-03-10-8-pm/concert/18674619 | - |
| tm-needtobreathe-2027-asheville-g5evz_kd9sqw9 | needtobreathe | verify (applied) | 18621552 | https://seatgeek.com/needtobreathe-tickets/asheville-north-carolina-thomas-wolfe-auditorium-at-harrah-s-cherokee-center-2027-03-11-7-pm/concert/18621552 | - |
| tm-def-leppard-2027-quebec-1aszk4agkesu4rw | def-leppard | verify (applied) | 18662458 | https://seatgeek.com/def-leppard-tickets/quebec-canada-videotron-centre-2027-03-11-7-30-pm/concert/18662458 | - |
| tm-dropkick-murphys-2027-portland-vv177z_kgksaw-ns | dropkick-murphys | verify (applied) | 18633572 | https://seatgeek.com/dropkick-murphys-tickets/portland-maine-state-theatre-portland-me-2027-03-11-7-pm/concert/18633572 | - |
| tm-mercyme-2027-roanoke-vv1avzk4agkdxzmi2 | mercyme | verify (applied) | 18692226 | https://seatgeek.com/mercyme-tickets/roanoke-virginia-berglund-center-2027-03-11-7-pm/concert/18692226 | - |
| tm-hans-zimmer-2027-orlando-1axzkfygkexmgrx | hans-zimmer | verify (applied) | 18601931 | https://seatgeek.com/hans-zimmer-tickets/orlando-florida-kia-center-2027-03-11-7-30-pm/concert/18601931 | - |
| tm-missio-2027-atlanta-vvg1zz_8mbtifq | missio | verify (applied) | 18492631 | https://seatgeek.com/missio-tickets/atlanta-georgia-the-loft-at-center-stage-2027-03-11-8-pm/concert/18492631 | - |
| tm-tobymac-2027-austin-g5diz_oelxrxd | tobymac | verify (applied) | 18543696 | https://seatgeek.com/tobymac-tickets/austin-texas-moody-center-atx-2027-03-11-7-pm/concert/18543696 | - |
| tm-the-red-clay-strays-2027-saskatoon-1av7z_kgkwfc4o1 | the-red-clay-strays | verify (applied) | 18639081 | https://seatgeek.com/the-red-clay-strays-tickets/saskatoon-canada-sasktel-centre-2027-03-11-7-pm/concert/18639081 | - |
| tm-jay-wheeler-2027-miami-vvg1vz_f7_l-6l | jay-wheeler | verify (applied) | 18649595 | https://seatgeek.com/jay-wheeler-tickets/miami-florida-kaseya-center-2027-03-11-8-pm/concert/18649595 | - |
| tm-blondshell-2027-minneapolis-vvg1bz_1dodkri | blondshell | verify (applied) | 18251039 | https://seatgeek.com/blondshell-tickets/minneapolis-minnesota-varsity-theater-minneapolis-2027-03-11-7-pm/concert/18251039 | - |
| tm-death-cab-for-cutie-2027-nashville-g5viz_3bvgq-a | death-cab-for-cutie | verify (applied) | 18604169 | https://seatgeek.com/death-cab-for-cutie-tickets/nashville-tennessee-the-truth-nashville-2027-03-11-8-pm/concert/18604169 | - |
| tm-sylvan-esso-2027-new-orleans-rz7hnez1afqk8n | sylvan-esso | verify (applied) | 18299183 | https://seatgeek.com/sylvan-esso-tickets/new-orleans-louisiana-tipitina-s-2027-03-11-8-pm/concert/18299183 | - |
| tm-michelle-branch-2027-tempe-1av0z_8gkntcuaa | michelle-branch | verify (applied) | 18508835 | https://seatgeek.com/michelle-branch-tickets/tempe-arizona-marquee-theatre-tempe-az-2027-03-11-7-30-pm/concert/18508835 | - |
| tm-flans-2027-las-vegas-z7r9jz1aaeaov | flans | verify (applied) | 18870610 | https://seatgeek.com/flans-tickets/las-vegas-nevada-the-theater-at-virgin-hotels-2027-03-11-8-pm/concert/18870610 | - |
| tm-grace-potter-2027-san-francisco-g5vyz_php4sdr | grace-potter | verify (applied) | 18755560 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/san-francisco-california-the-fillmore-san-francisco-2027-03-11-8-pm/concert/18755560 | - |
| tm-metallica-2027-las-vegas-1a9zko-gke0bqtz | metallica | verify (applied) | 18111116 | https://seatgeek.com/metallica-tickets/las-vegas-nevada-sphere-2027-03-11-8-30-pm/concert/18111116 | - |
| tm-staind-2027-tampa-vvg1vz_f6ermdd | staind | verify (applied) | 18654500 | https://seatgeek.com/staind-tickets/tampa-florida-benchmark-international-arena-2027-03-12-6-pm/concert/18654500 | - |
| tm-nickelback-2027-montreal-15d7z_fqpa0kk | nickelback | verify (applied) | 18664626 | https://seatgeek.com/nickelback-tickets/montreal-canada-centre-bell-2027-03-12-6-30-pm/concert/18664626 | - |
| tm-needtobreathe-2027-chattanooga-g5viz_kepfq3l | needtobreathe | verify (applied) | 18621553 | https://seatgeek.com/needtobreathe-tickets/chattanooga-tennessee-soldiers-and-sailors-memorial-auditorium-2027-03-12-7-pm/concert/18621553 | - |
| tm-valley-2027-atlanta-vvg1zz_32aklli | valley | verify (applied) | 18606100 | https://seatgeek.com/valley-tickets/atlanta-georgia-the-masquerade-hell-2027-03-12-7-pm/concert/18606100 | - |
| tm-greta-van-fleet-2027-charlotte-g5evz_kd5pkxs | greta-van-fleet | verify (applied) | 18641976 | https://seatgeek.com/greta-van-fleet-tickets/charlotte-north-carolina-spectrum-center-charlotte-2027-03-12-7-pm/concert/18641976 | - |
| tm-mercyme-2027-huntington-1avbz_fgkbqrak8 | mercyme | verify (applied) | 18692227 | https://seatgeek.com/mercyme-tickets/huntington-west-virginia-marshall-health-network-arena-2027-03-12-7-pm/concert/18692227 | - |
| tm-cody-johnson-2027-albany-k7vgf_p30ueon | cody-johnson | verify (applied) | 18842219 | https://seatgeek.com/cody-johnson-tickets/albany-new-york-mvp-arena-2027-03-12-7-pm/concert/18842219 | - |
| tm-polyphia-2027-charlotte-g5evz_ojpf6hx | polyphia | verify (applied) | 18536017 | https://seatgeek.com/polyphia-tickets/charlotte-north-carolina-the-fillmore-charlotte-2027-03-12-7-30-pm/concert/18536017 | - |
| tm-breaking-benjamin-2027-atlantic-city-vv1aezk49gkdmxvx- | breaking-benjamin | verify (applied) | 18742758 | https://seatgeek.com/breaking-benjamin-tickets/atlantic-city-new-jersey-ovation-hall-at-ocean-resort-casino-2027-03-12-7-30-pm/concert/18742758 | - |
| tm-phoebe-bridgers-2027-pittsburgh-1kaovpqdgaugc_p | phoebe-bridgers | verify (applied) | 18760633 | https://seatgeek.com/phoebe-bridgers-tickets/pittsburgh-pennsylvania-ppg-paints-arena-2027-03-12-7-30-pm/concert/18760633 | - |
| tm-gracie-abrams-2027-philadelphia-17gzv0g65pru4zd | gracie-abrams | verify (applied) | 18270573 | https://seatgeek.com/gracie-abrams-tickets/philadelphia-pennsylvania-xfinity-mobile-arena-2027-03-12-8-pm/concert/18270573 | - |
| tm-don-omar-2027-miami-vvg1vz_uk8ovtf | don-omar | verify (applied) | 18325223 | https://seatgeek.com/don-omar-tickets/miami-florida-kaseya-center-2027-03-12-8-pm/concert/18325223 | - |
| tm-tobymac-2027-san-antonio-g5diz_olf8jri | tobymac | verify (applied) | 18542854 | https://seatgeek.com/tobymac-tickets/san-antonio-texas-freeman-coliseum-2027-03-12-7-pm/concert/18542854 | - |
| tm-death-cab-for-cutie-2027-knoxville-g5viz_3xoa9li | death-cab-for-cutie | verify (applied) | 18603808 | https://seatgeek.com/death-cab-for-cutie-tickets/knoxville-tennessee-tennessee-theatre-2027-03-12-8-pm/concert/18603808 | - |
| tm-yacht-rock-revue-2027-nashville-vv17fz_3gktkih3j | yacht-rock-revue | unverify (applied) | - | - | stored URL failed: SeatGeek /events/18613108 returned HTTP 404 (listing confirmed gone); previously verified record no longer matches |
| tm-the-red-clay-strays-2027-edmonton-1av7z_kgksqo5v0 | the-red-clay-strays | verify (applied) | 18639082 | https://seatgeek.com/the-red-clay-strays-tickets/edmonton-canada-rogers-place-2027-03-12-7-pm/concert/18639082 | - |
| tm-jay-wheeler-2027-atlanta-vvg1zz_f288dbv | jay-wheeler | verify (applied) | 18649596 | https://seatgeek.com/jay-wheeler-tickets/atlanta-georgia-coca-cola-roxy-theatre-2027-03-12-8-pm/concert/18649596 | - |
| tm-rod-stewart-2027-hollywood-vvg1vz_3j9ejp4 | rod-stewart | verify (applied) | 18591364 | https://seatgeek.com/rod-stewart-tickets/hollywood-florida-hard-rock-live-hollywood-2027-03-12-8-pm/concert/18591364 | - |
| tm-remi-wolf-2027-minneapolis-vv1akzk46gkdn_2lp | remi-wolf | verify (applied) | 18664767 | https://seatgeek.com/remi-wolf-tickets/minneapolis-minnesota-the-armory-minneapolis-2027-03-12-7-30-pm/concert/18664767 | - |
| tm-the-rankin-family-2027-edmonton-1k78vpbmga2hetj | the-rankin-family | verify (applied) | 18761493 | https://seatgeek.com/the-rankin-family-tickets/edmonton-canada-northern-alberta-jubilee-auditorium-2027-03-12-7-30-pm/concert/18761493 | - |
| tm-jhene-aiko-2027-minneapolis-vv17bz_pgkm4rom4 | jhene-aiko | verify (applied) | 18783860 | https://seatgeek.com/jhene-aiko-tickets/minneapolis-minnesota-target-center-2027-03-12-7-30-pm/concert/18783860 | - |
| tm-blue-october-2027-des-moines-vvg1bz_1xphcoz | blue-october | verify (applied) | 18238362 | https://seatgeek.com/blue-october-tickets/des-moines-iowa-hoyt-sherman-place-2027-03-12-8-pm/concert/18238362 | - |
| tm-missio-2027-birmingham-z7r9jz1aazivp | missio | verify (applied) | 18776663 | https://seatgeek.com/missio-tickets/birmingham-alabama-workplay-theatre-2027-03-12-8-pm/concert/18776663 | - |
| tm-sylvan-esso-2027-birmingham-17fzv0g6gpo7w2j | sylvan-esso | verify (applied) | 18299185 | https://seatgeek.com/sylvan-esso-tickets/birmingham-alabama-iron-city-2027-03-12-8-pm/concert/18299185 | - |
| tm-yuridia-2027-dallas-vvg1yz_32hm5d6 | yuridia | verify (applied) | 18570406 | https://seatgeek.com/yuridia-tickets/dallas-texas-dos-equis-pavilion-2027-03-12-8-pm/concert/18570406 | - |
| tm-theory-of-a-deadman-2027-rama-1a8zkfngkeitbvf | theory-of-a-deadman | verify (applied) | 18570545 | https://seatgeek.com/theory-of-a-deadman-tickets/rama-canada-casino-rama-resort-2027-03-12-9-pm/concert/18570545 | - |
| tm-travis-tritt-2027-nashville-z7r9jz1a7jf0f | travis-tritt | verify (applied) | 18362997 | https://seatgeek.com/travis-tritt-tickets/nashville-tennessee-ryman-auditorium-2027-03-12-8-pm/concert/18362997 | - |
| tm-michelle-branch-2027-anaheim-vv1aazkf6gkdxx2ly | michelle-branch | verify (applied) | 18508836 | https://seatgeek.com/michelle-branch-tickets/anaheim-california-house-of-blues-anaheim-2027-03-12-7-pm/concert/18508836 | - |
| tm-tommy-emmanuel-2027-vancouver-1aozkfugkdvinj7 | tommy-emmanuel | verify (applied) | 18633861 | https://seatgeek.com/tommy-emmanuel-tickets/vancouver-canada-queen-elizabeth-theatre-vancouver-2027-03-12-8-pm/concert/18633861 | - |
| tm-flans-2027-san-diego-vvg1iz_3rf4hkp | flans | verify (applied) | 18612871 | https://seatgeek.com/flans-tickets/san-diego-california-san-diego-civic-theatre-2027-03-12-8-pm/concert/18612871 | - |
| tm-foreigner-2027-las-vegas-1avjz_kgkursnk8 | foreigner | verify (applied) | 18723999 | https://seatgeek.com/foreigner-tickets/las-vegas-nevada-venetian-theatre-at-the-venetian-resort-2027-03-12-8-pm/concert/18723999 | - |
| tm-sting-2027-las-vegas-1ayzk4agkec6msw | sting | verify (applied) | 18674620 | https://seatgeek.com/sting-tickets/las-vegas-nevada-the-colosseum-at-caesars-palace-2027-03-12-8-pm/concert/18674620 | - |
| tm-staind-2027-west-palm-beach-vvg1vz_kdb8l2e | staind | verify (applied) | 18654501 | https://seatgeek.com/staind-tickets/west-palm-beach-florida-ithink-financial-amphitheatre-2027-03-13-6-pm/concert/18654501 | - |
| tm-dinosaur-jr-2027-boston-vv16vzkf4vvza5c5kf | dinosaur-jr | verify (applied) | 18540462 | https://seatgeek.com/dinosaur-jr-tickets/boston-massachusetts-citizens-house-of-blues-boston-2027-03-13-7-pm/concert/18540462 | - |
| tm-greta-van-fleet-2027-knoxville-g5viz_fat50pa | greta-van-fleet | verify (applied) | 18641980 | https://seatgeek.com/greta-van-fleet-tickets/knoxville-tennessee-thompson-boling-arena-at-food-city-center-2027-03-13-7-pm/concert/18641980 | - |
| tm-def-leppard-2027-newark-vv1aezk4kgkdvinob | def-leppard | verify (applied) | 18662381 | https://seatgeek.com/def-leppard-tickets/newark-new-jersey-prudential-center-2027-03-13-7-pm/concert/18662381 | - |
| tm-cody-johnson-2027-albany-k7vgf_4nhl9nn | cody-johnson | verify (applied) | 18773452 | https://seatgeek.com/cody-johnson-tickets/albany-new-york-mvp-arena-2027-03-13-7-pm/concert/18773452 | - |
| tm-polyphia-2027-orlando-17fov0g6gemc12a | polyphia | verify (applied) | 18312347 | https://seatgeek.com/polyphia-tickets/orlando-florida-hard-rock-live-orlando-2027-03-13-7-30-pm/concert/18312347 | - |
| tm-gracie-abrams-2027-philadelphia-17gzv0g65prugzw | gracie-abrams | verify (applied) | 18270574 | https://seatgeek.com/gracie-abrams-tickets/philadelphia-pennsylvania-xfinity-mobile-arena-2027-03-13-8-pm/concert/18270574 | - |
| tm-hans-zimmer-2027-miami-vvg1vz_3gotwd8 | hans-zimmer | verify (applied) | 18601933 | https://seatgeek.com/hans-zimmer-tickets/miami-florida-kaseya-center-2027-03-13-8-pm/concert/18601933 | - |
| tm-needtobreathe-2027-columbia-g5evz_kkuppj_ | needtobreathe | verify (applied) | 18621554 | https://seatgeek.com/needtobreathe-tickets/columbia-south-carolina-township-auditorium-2027-03-13-8-pm/concert/18621554 | - |
| tm-valley-2027-charlotte-g5evz_3nrncxj | valley | verify (applied) | 18606490 | https://seatgeek.com/valley-tickets/charlotte-north-carolina-the-underground-at-the-fillmore-charlotte-2027-03-13-8-pm/concert/18606490 | - |
| tm-mico-2027-cleveland-rz7hnez1afut40 | mico | verify (applied) | 18746851 | https://seatgeek.com/mico-tickets/cleveland-ohio-globe-iron-2027-03-13-8-pm/concert/18746851 | - |
| tm-theory-of-a-deadman-2027-toronto-1a8zkfngked-56c | theory-of-a-deadman | verify (applied) | 18570546 | https://seatgeek.com/theory-of-a-deadman-tickets/toronto-canada-the-theatre-at-great-canadian-casino-resort-toronto-2027-03-13-8-pm/concert/18570546 | - |
| tm-feid-2027-montreal-1ad7z_4gkd0zh9f | feid | verify (applied) | 18746768 | https://seatgeek.com/feid-tickets/montreal-canada-centre-bell-2027-03-13-8-pm/concert/18746768 | - |
| tm-the-rankin-family-2027-calgary-1k78vpbmgac53nm | the-rankin-family | verify (applied) | 18761494 | https://seatgeek.com/the-rankin-family-tickets/calgary-canada-southern-alberta-jubilee-auditorium-2027-03-13-7-30-pm/concert/18761494 | - |
| tm-jhene-aiko-2027-milwaukee-vv17jz_pgkuxx_4x | jhene-aiko | verify (applied) | 18783857 | https://seatgeek.com/jhene-aiko-tickets/milwaukee-wisconsin-fiserv-forum-2027-03-13-7-30-pm/concert/18783857 | - |
| tm-sylvan-esso-2027-nashville-g5viz_g3v82ae | sylvan-esso | verify (applied) | 18299188 | https://seatgeek.com/sylvan-esso-tickets/nashville-tennessee-brooklyn-bowl-nashville-2027-03-13-7-pm/concert/18299188 | - |
| tm-yacht-rock-revue-2027-nashville-g5viz_k26z3ab | yacht-rock-revue | verify (applied) | 18613250 | https://seatgeek.com/yacht-rock-revue-tickets/nashville-tennessee-the-truth-nashville-2027-03-13-8-pm/concert/18613250 | - |
| tm-remi-wolf-2027-milwaukee-vv1a6zk4kgkei14ha | remi-wolf | verify (applied) | 18664770 | https://seatgeek.com/remi-wolf-tickets/milwaukee-wisconsin-landmark-credit-union-live-2027-03-13-8-pm/concert/18664770 | - |
| tm-michelle-branch-2027-los-angeles-vv170z_8gksjroc_ | michelle-branch | verify (applied) | 18508837 | https://seatgeek.com/michelle-branch-tickets/los-angeles-california-the-wiltern-2027-03-13-7-pm/concert/18508837 | - |
| tm-grace-potter-2027-napa-g5vyz_ppqswad | grace-potter | verify (applied) | 18755562 | https://seatgeek.com/grace-potter-the-nocturnals-tickets/napa-california-uptown-theatre-napa-2027-03-13-7-pm/concert/18755562 | - |
| tm-los-tigres-del-norte-2027-temecula-vvg1iz_km0aey4 | los-tigres-del-norte | verify (applied) | 18652912 | https://seatgeek.com/los-tigres-del-norte-tickets/temecula-california-pechanga-resort-casino-2027-03-13-8-pm/concert/18652912 | - |
| tm-foreigner-2027-las-vegas-1avjz_kgkurwnkf | foreigner | verify (applied) | 18724000 | https://seatgeek.com/foreigner-tickets/las-vegas-nevada-venetian-theatre-at-the-venetian-resort-2027-03-13-8-pm/concert/18724000 | - |
| tm-metallica-2027-las-vegas-1a9zko-gkepzxff | metallica | verify (applied) | 18111118 | https://seatgeek.com/metallica-tickets/las-vegas-nevada-sphere-2027-03-13-8-30-pm/concert/18111118 | - |
| tm-blue-october-2027-rockford-17f8v0g61mnfk5g | blue-october | verify (applied) | 18239397 | https://seatgeek.com/blue-october-tickets/rockford-illinois-hard-rock-live-rockford-2027-03-14-6-pm/concert/18239397 | - |
| tm-needtobreathe-2027-orlando-1axzkfggkdmxefx | needtobreathe | verify (applied) | 18621555 | https://seatgeek.com/needtobreathe-tickets/orlando-florida-hard-rock-live-orlando-2027-03-14-7-pm/concert/18621555 | - |
| tm-valley-2027-washington-16vfz_333g7mktl | valley | verify (applied) | 18606068 | https://seatgeek.com/valley-tickets/washington-district-of-columbia-9-30-club-2027-03-14-7-pm/concert/18606068 | - |
| tm-mercyme-2027-highland-heights-1avbz_fgkwx5pep | mercyme | verify (applied) | 18692229 | https://seatgeek.com/mercyme-tickets/highland-heights-kentucky-truist-arena-2027-03-14-7-pm/concert/18692229 | - |
| tm-hans-zimmer-2027-tampa-vvg1vz_3xhwnhj | hans-zimmer | verify (applied) | 18601934 | https://seatgeek.com/hans-zimmer-tickets/tampa-florida-benchmark-international-arena-2027-03-14-7-30-pm/concert/18601934 | - |
| tm-don-omar-2027-orlando-17fov0g6u6m7kw6 | don-omar | verify (applied) | 18325188 | https://seatgeek.com/don-omar-tickets/orlando-florida-kia-center-2027-03-14-8-pm/concert/18325188 | - |
| tm-the-red-clay-strays-2027-winnipeg-1av7z_kgkgyzwh1 | the-red-clay-strays | verify (applied) | 18639084 | https://seatgeek.com/the-red-clay-strays-tickets/winnipeg-canada-canada-life-centre-2027-03-14-7-pm/concert/18639084 | - |
| tm-jay-wheeler-2027-charlotte-g5evz_f75dxcp | jay-wheeler | verify (applied) | 18649599 | https://seatgeek.com/jay-wheeler-tickets/charlotte-north-carolina-ovens-auditorium-2027-03-14-8-pm/concert/18649599 | - |
| tm-missio-2027-nashville-z7r9jz1aazivj | missio | verify (applied) | 18846259 | https://seatgeek.com/missio-tickets/nashville-tennessee-the-end-2027-03-14-7-30-pm/concert/18846259 | - |
| tm-morat-2027-hidalgo-g5diz_1bprewh | morat | verify (applied) | 18251579 | https://seatgeek.com/morat-tickets/hidalgo-texas-payne-arena-2027-03-14-8-pm/concert/18251579 | - |
| tm-yuridia-2027-el-paso-vvg1yz_3ggzxqt | yuridia | verify (applied) | 18570407 | https://seatgeek.com/yuridia-tickets/el-paso-texas-don-haskins-center-2027-03-14-8-pm/concert/18570407 | - |
| tm-tommy-emmanuel-2027-calgary-1k78vpuega13dcp | tommy-emmanuel | verify (applied) | 18634114 | https://seatgeek.com/tommy-emmanuel-tickets/calgary-canada-southern-alberta-jubilee-auditorium-2027-03-14-8-pm/concert/18634114 | - |
| tm-flans-2027-los-angeles-vv1aazkfsgkdiitze | flans | verify (applied) | 18612688 | https://seatgeek.com/flans-tickets/los-angeles-california-orpheum-theatre-los-angeles-2027-03-14-8-pm/concert/18612688 | - |
| tm-blondshell-2027-washington-17a8v0g61wjljxg | blondshell | verify (applied) | 18251055 | https://seatgeek.com/blondshell-tickets/washington-district-of-columbia-9-30-club-2027-03-15-7-pm/concert/18251055 | - |
| tm-greta-van-fleet-2027-fort-worth-vvg1yz_f6vci7r | greta-van-fleet | verify (applied) | 18641983 | https://seatgeek.com/greta-van-fleet-tickets/fort-worth-texas-dickies-arena-2027-03-15-7-pm/concert/18641983 | - |
| tm-the-rankin-family-2027-winnipeg-1aozk4ngkerkp1s | the-rankin-family | verify (applied) | 18761503 | https://seatgeek.com/the-rankin-family-tickets/winnipeg-canada-burton-cummings-theatre-2027-03-15-7-30-pm/concert/18761503 | - |
| tm-jhene-aiko-2027-kansas-city-vv17bz_pgkmduzpp | jhene-aiko | verify (applied) | 18783859 | https://seatgeek.com/jhene-aiko-tickets/kansas-city-missouri-t-mobile-center-2027-03-15-7-30-pm/concert/18783859 | - |
| tm-staind-2027-birmingham-1aozk4vgkdpep6o | staind | verify (applied) | 18654502 | https://seatgeek.com/staind-tickets/birmingham-alabama-legacy-arena-at-the-bjcc-2027-03-16-6-pm/concert/18654502 | - |
| tm-hans-zimmer-2027-atlanta-vvg1zz_3ebknkc | hans-zimmer | verify (applied) | 18601941 | https://seatgeek.com/hans-zimmer-tickets/atlanta-georgia-state-farm-arena-1-2027-03-16-7-30-pm/concert/18601941 | - |
| tm-polyphia-2027-atlanta-vvg1zz_gwmeyrd | polyphia | verify (applied) | 18312348 | https://seatgeek.com/polyphia-tickets/atlanta-georgia-coca-cola-roxy-theatre-2027-03-16-7-30-pm/concert/18312348 | - |
| tm-phoebe-bridgers-2027-newark-vv17fz_pgkrzlrgr | phoebe-bridgers | verify (applied) | 18760638 | https://seatgeek.com/phoebe-bridgers-tickets/newark-new-jersey-prudential-center-2027-03-16-7-30-pm/concert/18760638 | - |
| tm-gracie-abrams-2027-brooklyn-17gzv0g61s0b9dq | gracie-abrams | verify (applied) | 18270579 | https://seatgeek.com/gracie-abrams-tickets/brooklyn-new-york-barclays-center-2027-03-16-8-pm/concert/18270579 | - |
| tm-pink-martini-2027-toronto-177zv0g65s2z1n6 | pink-martini | verify (applied) | 18281445 | https://seatgeek.com/pink-martini-tickets/toronto-canada-roy-thomson-hall-2027-03-16-8-pm/concert/18281445 | - |
| tm-valley-2027-philadelphia-vv1aezkfygkdw6utw | valley | verify (applied) | 18606537 | https://seatgeek.com/valley-tickets/philadelphia-pennsylvania-brooklyn-bowl-philadelphia-2027-03-16-8-pm/concert/18606537 | - |
| tm-greta-van-fleet-2027-tulsa-1aezz_kgkdnv4sg | greta-van-fleet | verify (applied) | 18641984 | https://seatgeek.com/greta-van-fleet-tickets/tulsa-oklahoma-bok-center-2027-03-16-7-pm/concert/18641984 | - |
| tm-tobymac-2027-sioux-falls-vv1akzkg_gkd7w414 | tobymac | verify (applied) | 18175905 | https://seatgeek.com/tobymac-tickets/sioux-falls-south-dakota-denny-sanford-premier-center-2027-03-16-7-pm/concert/18175905 | - |
| tm-needtobreathe-2027-memphis-g5viz_k1t4cqs | needtobreathe | verify (applied) | 18621556 | https://seatgeek.com/needtobreathe-tickets/memphis-tennessee-satellite-music-hall-2027-03-17-6-pm/concert/18621556 | - |
| tm-def-leppard-2027-boston-vv1a8vp88ga16tl3 | def-leppard | verify (applied) | 18662380 | https://seatgeek.com/def-leppard-tickets/boston-massachusetts-td-garden-2027-03-17-7-pm/concert/18662380 | - |
| tm-theory-of-a-deadman-2027-windsor-1avzz_ogktpe4kz | theory-of-a-deadman | verify (applied) | 18560921 | https://seatgeek.com/theory-of-a-deadman-tickets/windsor-canada-the-colosseum-at-caesars-windsor-2027-03-17-7-pm/concert/18560921 | - |
| tm-phoebe-bridgers-2027-newark-vv1kfz_9vyg7cw_y | phoebe-bridgers | verify (applied) | 18784688 | https://seatgeek.com/phoebe-bridgers-tickets/newark-new-jersey-prudential-center-2027-03-17-7-30-pm/concert/18784688 | - |
| tm-gracie-abrams-2027-brooklyn-17gzv0g65ie2coz | gracie-abrams | verify (applied) | 18270580 | https://seatgeek.com/gracie-abrams-tickets/brooklyn-new-york-barclays-center-2027-03-17-8-pm/concert/18270580 | - |
| tm-tobymac-2027-fargo-vv1akzkf_gkd8vyo- | tobymac | verify (applied) | 18542853 | https://seatgeek.com/tobymac-tickets/fargo-north-dakota-fargodome-2027-03-17-7-pm/concert/18542853 | - |
| tm-remi-wolf-2027-cincinnati-1kaovpo_gagbfxb | remi-wolf | verify (applied) | 18664773 | https://seatgeek.com/remi-wolf-tickets/cincinnati-ohio-andrew-j-brady-music-center-2027-03-17-8-pm/concert/18664773 | - |
| tm-polyphia-2027-birmingham-1aozkfbgkdtjfo5 | polyphia | verify (applied) | 18536027 | https://seatgeek.com/polyphia-tickets/birmingham-alabama-avondale-brewing-company-2027-03-17-7-30-pm/concert/18536027 | - |
| tm-hans-zimmer-2027-nashville-g5viz_3pzfvfc | hans-zimmer | verify (applied) | 18601967 | https://seatgeek.com/hans-zimmer-tickets/nashville-tennessee-bridgestone-arena-2027-03-17-7-30-pm/concert/18601967 | - |
| tm-tommy-emmanuel-2027-winnipeg-1k78vpupga1vvti | tommy-emmanuel | verify (applied) | 18633853 | https://seatgeek.com/tommy-emmanuel-tickets/winnipeg-canada-burton-cummings-theatre-2027-03-17-8-pm/concert/18633853 | - |
| tm-too-many-zooz-2027-colorado-springs-1ae0z_3gkzlv-ok | too-many-zooz | verify (applied) | 18612556 | https://seatgeek.com/too-many-zooz-tickets/colorado-springs-colorado-black-sheep-2027-03-17-8-pm/concert/18612556 | - |
| tm-tori-kelly-2027-san-diego-vvg1iz_pmacvcd | tori-kelly | verify (applied) | 18778540 | https://seatgeek.com/tori-kelly-tickets/san-diego-california-house-of-blues-san-diego-2027-03-17-7-pm/concert/18778540 | - |
| tm-foreigner-2027-las-vegas-1avjz_kgkursnk_ | foreigner | verify (applied) | 18724001 | https://seatgeek.com/foreigner-tickets/las-vegas-nevada-venetian-theatre-at-the-venetian-resort-2027-03-17-8-pm/concert/18724001 | - |
| tm-needtobreathe-2027-memphis-g5viz_k1tpwrf | needtobreathe | verify (applied) | 18621561 | https://seatgeek.com/needtobreathe-tickets/memphis-tennessee-satellite-music-hall-2027-03-18-6-pm/concert/18621561 | - |
| tm-valley-2027-boston-vv177z_3gkmvpndn | valley | verify (applied) | 18606067 | https://seatgeek.com/valley-tickets/boston-massachusetts-paradise-rock-club-2027-03-18-7-pm/concert/18606067 | - |
| tm-the-red-clay-strays-2027-uncasville-g5vvz_koktqjf | the-red-clay-strays | verify (applied) | 18639085 | https://seatgeek.com/the-red-clay-strays-tickets/uncasville-connecticut-mohegan-sun-arena-2027-03-18-7-pm/concert/18639085 | - |
| tm-staind-2027-oklahoma-city-vvg1yz_kb9ngdb | staind | verify (applied) | 18654504 | https://seatgeek.com/staind-tickets/oklahoma-city-oklahoma-paycom-center-2027-03-18-6-pm/concert/18654504 | - |
| tm-blondshell-2027-boston-vvg17z_1uqvup8 | blondshell | verify (applied) | 18251060 | https://seatgeek.com/blondshell-tickets/boston-massachusetts-citizens-house-of-blues-boston-2027-03-18-7-pm/concert/18251060 | - |
| tm-mercyme-2027-florence-g5evz_fmi8uks | mercyme | verify (applied) | 18692228 | https://seatgeek.com/mercyme-tickets/florence-south-carolina-florence-center-2027-03-18-7-pm/concert/18692228 | - |
| tm-jhene-aiko-2027-columbus-vv17fz_pgkmwl1_h | jhene-aiko | verify (applied) | 18783858 | https://seatgeek.com/jhene-aiko-tickets/columbus-ohio-nationwide-arena-2027-03-18-7-30-pm/concert/18783858 | - |
| tm-morat-2027-orlando-17fov0g61xg_prh | morat | verify (applied) | 18251530 | https://seatgeek.com/morat-tickets/orlando-florida-kia-center-2027-03-18-8-pm/concert/18251530 | - |
| tm-death-cab-for-cutie-2027-miami-beach-vvg1vz_3ltyqny | death-cab-for-cutie | verify (applied) | 18603788 | https://seatgeek.com/death-cab-for-cutie-tickets/miami-beach-florida-the-fillmore-miami-beach-at-jackie-gleason-theater-2027-03-18-8-pm/concert/18603788 | - |

## Skipped before API checks

| showId | artist | reason |
| --- | --- | --- |
| tm-morgan-wallen-2026-gainesville-2200635d19f97a46 | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-gainesville-2200635d1be07abe | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-denver-1e00635df7cf9add | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-denver-1e00635df7d99ae8 | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-pittsburgh-1600635c84ff1ead | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-pittsburgh-1600635d93d83472 | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-chicago-z7r9jz1a7qtbn | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-chicago-z7r9jz1a7qtba | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-clemson-z7r9jz1a7qtbd | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-clemson-z7r9jz1a7qtb7 | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-baltimore-z7r9jz1a7qtba2 | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-baltimore-z7r9jz1a7qtbk | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-ann-arbor-z7r9jz1a7qtbs | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morgan-wallen-2026-philadelphia-0200635da084a7a9 | morgan-wallen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b0064350404814e | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b006435046481aa | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b006435047f81c1 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b006435049481d0 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643504a381d8 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643504c881f8 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643504e38212 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643505178231 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b0064350525823a | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643505428256 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b006435054e8262 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643505888295 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643505aa82b9 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643505d182df | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643505dd82e6 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643505ee82f4 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b0064350690838a | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643506ae83a2 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643506bf83b6 | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643506cf83cb | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-harry-styles-2026-new-york-3b00643506da83de | harry-styles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-stanford-1c006429c95ea2b8 | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-stanford-1c006429c9dda300 | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-stanford-1c006435858268ec | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-las-vegas-17006429d233149a | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-las-vegas-17006429e3354a8c | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-las-vegas-17006429e3454a9e | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-las-vegas-17006429e3514ab0 | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-east-rutherford-00006429eb39bb6f | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-east-rutherford-00006429ed30bceb | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-foxborough-0100642cbd7ab56b | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-chicago-0400642acbbd5d44 | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-inglewood-0a006429ab3c5ef1 | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-inglewood-0a006429b1b363a4 | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-inglewood-0a006429b2cb6418 | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-oakland-1c00631913d14ad8 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-oakland-1c00631a8fc31891 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-oakland-1c00632490b77e47 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-los-angeles-2c00631bd2240c78 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-los-angeles-2c00631bd1f40c75 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-inglewood-09006319299f5deb | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-inglewood-090063192f945f68 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-inglewood-09006325c6486b2e | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-austin-3a00631b9ce923db | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-austin-3a00631b9e202403 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-austin-3a00631b9f022430 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-atlanta-0e00631a8e691e65 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-atlanta-0e00631a8f331ed1 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-atlanta-0e006325bea26298 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-brooklyn-30006319f49f4acd | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-montreal-31006319de3a2b37 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ariana-grande-2026-chicago-0400631adf313481 | ariana-grande | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jay-z-2026-bronx-1d006473d9d109cb | jay-z | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jay-z-2026-bronx-1d006473db760a7f | jay-z | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-hartford-z7r9jz1a706ep | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-hartford-z7r9jz1a70677 | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-pittsburgh-1avbz_agkm9w2rv | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-washington-1avfz_agkvqmncz | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-charlotte-g5evz_auyed-b | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-charlotte-g5evz_auyt5-g | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-chicago-vv178z_agkyetuoa | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-chicago-vv178z_agkmlebgy | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-boston-vv177z_agksbtqpc | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-boston-vvg17z_13s_x9k | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-montreal-1ad7z_agkmby4v9 | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-montreal-1ad7z_agkmbsav_ | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-toronto-1avzz_agkmwmykb | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-toronto-1avzz_agkvcvogj | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-columbus-vv17fz_agkmtn2ij | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-columbus-vv17fz_agkmtnri- | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-philadelphia-1adzz_agkmzlmmg | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-philadelphia-1adzz_agkmzoemy | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-atlanta-vvg1zz_auw2ij5 | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-orlando-1aefz_agkup8poj | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-orlando-1aefz_agkuwopdf | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-sunrise-z7r9jz1a7067f | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-sunrise-z7r9jz1a7067o | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-olivia-rodrigo-2026-nashville-g5viz_avcebgh | olivia-rodrigo | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-east-rutherford-k7vgfbydolwcm | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-east-rutherford-k7vgfbydonw2z | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-pittsburgh-1avbzbygkuhq626 | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-philadelphia-vv1aezk8pgkdj_ywf | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-philadelphia-vv17fz_egkssn1i0 | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-foxborough-vv1a8vn0_ga221kn | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-tampa-vvg1vz_exa-kfw | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-new-orleans-g5vizbye_a_hw | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-miami-vvg1vz_ekc64hs | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-miami-vvg1vz_e-dkwj_ | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-san-antonio-g5dizbyc__upm | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-colorado-springs-z7r9jz1a7o9_a | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-inglewood-vvg1izbyqbb4mx | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-inglewood-vvg1iz_eheo7is | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-santa-clara-g5vyz_epx9ygn | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-santa-clara-g5vyz_eejsdnx | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-vancouver-16v7zbyrvg7dkhm | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-vancouver-1av7z_egkshvjex | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bruno-mars-2026-vancouver-1k78v0fjgacrkay | bruno-mars | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-inglewood-vv1aazkovgkdf4iwr | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-inglewood-vv1aazkovgkdf_jwm | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-palm-desert-vvg1iz_6abv7yw | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-san-jose-g5vyz_663mr7p | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-san-jose-g5vyz_6x6bktl | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-dallas-vvg1yz_6c939ia | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-atlanta-vvg1zz_66u4nyt | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-atlanta-vvg1zz_f6arur7 | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-miami-vvg1vz_6knubnj | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-miami-vvg1vz_6r8_upj | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-baltimore-1a4zkosgf76zecv | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-boston-vv177z_6gkrmuczn | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-newark-vv1aezkosgketdd_b | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-brooklyn-1ayzkosgkdghkeg | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-brooklyn-1adzz_6gktq1p0z | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-belmont-park-15dzz_619b3pj | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-glendale-z7r9jz1a7jm | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-nashville-z7r9jz1a7js | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-milwaukee-0700632fb5d7362c | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-chicago-04006331fcb85a8a | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-denver-1e006330c3b936ad | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-las-vegas-1700632f29ecabed | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-san-diego-0a006331da303659 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-seattle-0f00632ea04f19df | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-inglewood-0a006331dc273765 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-minneapolis-0600632e29196b3e | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-toronto-1000632fe9bb4345 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-toronto-1000632fe9c34349 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-detroit-0800632ca3272367 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-east-rutherford-00006331cc3a2a14 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-east-rutherford-00006331cecb2b77 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-philadelphia-02006331ed9c6125 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-foxborough-0100632fcae52e03 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-foxborough-01006331f67e74d9 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-indianapolis-050063299afd15f3 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-arlington-z7r9jz1a7jw | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-hollywood-0d006331a7d91aff | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-hollywood-0d006331f45e4089 | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ed-sheeran-2026-tampa-0d006331d60a3a7a | ed-sheeran | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-summer-walker-2026-dallas-vvg1yz_dphg_3m | summer-walker | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-summer-walker-2026-austin-g5diz_dpyyjel | summer-walker | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-summer-walker-2026-los-angeles-g5eyz_dpcrysi | summer-walker | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-summer-walker-2026-oakland-g5vyz_dptbovy | summer-walker | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-summer-walker-2026-seattle-vvg1hz_d9kqqkt | summer-walker | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-summer-walker-2026-vancouver-1f78v0uvf8z7g576 | summer-walker | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-madrid-z698xz2qz16ezdbsgk | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-madrid-z698xz2qz16ez94-rv | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-arlington-z7r9jz1a7ooui | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-arlington-z7r9jz1a7oout | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bts-2026-toronto-1avzz_egkicklrr | bts | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bad-bunny-2026-marseille-z7r9jz1a7baxb | bad-bunny | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-charli-xcx-2026-philadelphia-17gzv0g6gp0_67j | charli-xcx | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-charli-xcx-2026-brooklyn-17gzv0g6g9lbbzt | charli-xcx | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-charli-xcx-2026-washington-17a8v0g6gknsol1 | charli-xcx | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-charli-xcx-2026-san-diego-vvg1iz_gpnxmrx | charli-xcx | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-charli-xcx-2026-inglewood-vvg10z_g9gehi7 | charli-xcx | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rosalia-2026-oakland-g5vyzbumkyr1f | rosalia | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-summer-walker-2026-chicago-vvg18z_uroiect | summer-walker | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bad-bunny-2026-brussels-z7r9jz1a7xzuo | bad-bunny | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zach-bryan-2026-arlington-z7r9jz1a7r4vu | zach-bryan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zach-bryan-2026-glendale-z7r9jz1a7r4vt | zach-bryan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zach-bryan-2026-dover-z7r9jz1a7r4vz | zach-bryan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zach-bryan-2026-dover-z7r9jz1a7r4vj | zach-bryan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jelly-roll-2026-colorado-springs-z7r9jz1a7xfou | jelly-roll | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tame-impala-2026-minneapolis-z7r9jz1a7-f_m | tame-impala | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tame-impala-2026-houston-z7r9jz1a7-f_z | tame-impala | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tame-impala-2026-houston-z7r9jz1a7-a4m | tame-impala | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jay-z-2026-inglewood-vvg1iz_gntjqqm | jay-z | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-niall-horan-2026-amsterdam-z698xzbpz1a9focb | niall-horan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-niall-horan-2026-amsterdam-z698xzbpz16vxbu8jy | niall-horan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-niall-horan-2026-barcelona-z698xz2qz16va-q_8k | niall-horan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-niall-horan-2026-munich-z698xzc2z1kaaofap | niall-horan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-san-francisco-g5vyzbs0ua9tw | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-inglewood-vv170zbsgkihfzey | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-san-diego-vvg1izbsi8_kno | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-phoenix-1av0zbsgknh-n_z | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-houston-z7r9jz1a7js4g | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-miami-vvg1vzbs0fdfw5 | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-tampa-vvg1vzbslmpvjz | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-charlotte-g5evzbsemdalv | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-baltimore-1avfzbsgknfre1x | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-washington-1a4zkgygkdpgprp | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-toronto-1k7zvncbgagve_c | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-san-diego-z7r9jz1a7x8gw | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-glendale-z7r9jz1a7x8gy | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-oklahoma-city-z7r9jz1a7x8av | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-houston-z7r9jz1a7x8ae | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-atlanta-vvg1zz_fxet19l | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-sunrise-z7r9jz1a7x8vw | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-charlotte-g5evz_fneqevn | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-nashville-g5viz_fja3nq8 | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-saint-louis-vv1akzk3fgkey5tam | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-kansas-city-vv1kbz_fjfg7wetj | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-minneapolis-vv1akzk3agkeivme6 | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-milwaukee-vv1a6zk3fgkdlouyw | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-columbus-vv1kv8v0xbga57f2- | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-washington-1a4zk3vgkd85lni | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-cleveland-z7r9jz1a7xav7 | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-toronto-1a8zk36gkdv1i_l | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-boston-vv1avzk36gkdfnkex | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-philadelphia-1kgzv0xbga5zeae | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-newark-vv1aezk3fgkdhlmuf | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sombr-2026-new-york-g5diz_flffpzi | sombr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-chicago-z7r9jz1aazo4o | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-champaign-z7r9jz1a70ijb | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-hamilton-177zv0g65247nfx | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-toronto-177zv0g65ctmbsj | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-boston-vvg17z_51ivlnd | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-university-park-vvg1fz_55aanmw | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-houston-z7r9jz1a70t74 | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-columbus-vvg1fz_52gqiba | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-atlanta-vvg1zz_527ymui | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-miami-vvg1vz_51zozkr | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-miami-vvg1vz_5ctzbz1 | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-chicago-vvg18z_52-bljx | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-chicago-vvg18z_52-dlqv | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bad-bunny-2026-san-juan-z7r9jz1aazgb_ | bad-bunny | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bad-bunny-2026-san-juan-z7r9jz1aazm40 | bad-bunny | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-karol-g-2026-arlington-z7r9jz1a7xfrb | karol-g | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-metallica-2026-uncasville-g5vvz_6nrigot | metallica | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-metallica-2026-uncasville-g5vvz_6n-zpjb | metallica | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-my-chemical-romance-2026-singapore-z7r9jz1a7oup6 | my-chemical-romance | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-kansas-city-z7r9jz1a70v1a | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-saint-paul-z7r9jz1a7xf0u | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-orlando-1aefz_fgkd1sjat | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-sunrise-z7r9jz1a70v8i | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-houston-z7r9jz1a7x4fs | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-austin-g5diz_fxgrqaf | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-fort-worth-vvg1yz_flxlbcf | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-salt-lake-city-z7r9jz1a7x_ag | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-portland-vvg1hz_fbodkr9 | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-sacramento-g5vyz_fmsnbtg | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-san-diego-z7r9jz1a7xpf- | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-las-vegas-z7r9jz1a7xpfb | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-teddy-swims-2026-phoenix-1av0z_fgkbna4b9 | teddy-swims | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-don-omar-2026-hartford-z7r9jz1a70eoa | don-omar | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-don-omar-2026-san-antonio-g5diz_1dg8uln | don-omar | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-don-omar-2026-houston-z7r9jz1a70e_w | don-omar | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-don-omar-2026-ontario-vvg10z_1tpplao | don-omar | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-don-omar-2026-las-vegas-z7r9jz1a70eqs | don-omar | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-don-omar-2026-salt-lake-city-z7r9jz1a70efv | don-omar | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-don-omar-2026-san-jose-g5vyz_1mqembe | don-omar | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-don-omar-2026-phoenix-17k8v0g61tfaez1 | don-omar | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-abilene-z7r9jz1a7-v0n | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-lubbock-z7r9jz1a70v8t | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-tulsa-z7r9jz1a7-v0_ | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-wichita-z7r9jz1a7-v0p | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-milwaukee-z7r9jz1a7-v04 | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-grand-rapids-vv1kezv0_8ga1aqp6 | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-detroit-vv17oz_kgkmvfl46 | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-toronto-1avzz_kgkvawuqh | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-portland-vv177z_kgkuvxsds | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-albany-z7r9jz1a7-v0o | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-cleveland-z7r9jz1a7-z0p | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-nashville-vv1aazkosgkezrhqm | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-north-tonawanda-z7r9jz1aazwby | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-boston-vv177z_kgkw31n77 | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-philadelphia-vv1aezkowgkdcmrr7 | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-jacksonville-z7r9jz1a7-v03 | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-clearwater-z7r9jz1a7-v0f | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-orlando-1aefz_kgknmxmnk | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-atlanta-vvg1zz_6ddzdk3 | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blue-october-2026-nashville-g5viz_kskltsv | blue-october | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-pentatonix-2026-tacoma-vvg1hz_2zdlw0j | pentatonix | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-pentatonix-2026-bozeman-z7r9jz1aaz-xz | pentatonix | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-pentatonix-2026-casper-g5vzz_2uvfg47 | pentatonix | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-pentatonix-2026-grand-rapids-vvg1oz_2h1hwe2 | pentatonix | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-pentatonix-2026-louisville-1apzkf7gker9zih | pentatonix | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-pentatonix-2026-buffalo-k7vgf_8kru5hf | pentatonix | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-pentatonix-2026-cleveland-z7r9jz1aazofo | pentatonix | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-pentatonix-2026-pittsburgh-1apzkfdgkdrcd8b | pentatonix | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-pentatonix-2026-hamilton-1a8zkf7gkdvkv7f | pentatonix | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-forest-brussels-z698xzg2z16vrkgpa9 | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-dusseldorf-z698xzc2z16vq4jjgn | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-berlin-z698xzc2z16vfognfa | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-wheatland-g5vyz_2qphiow | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-san-francisco-g5vyz_2fimqin | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-vancouver-1778v0g62hxtorg | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-seattle-vvg1hz_2qgz489 | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-denver-g5vzz_2qdtig- | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-chicago-vvg18z_2o77qju | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-boston-vvg17z_2pblciw | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-toronto-177zv0g6294fsr8 | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-atlanta-z7r9jz1aazdby | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-louisville-z7r9jz1aazdbs | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-grand-rapids-vvg1oz_cnishwh | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-silver-spring-17a8v0g6cngp9y6 | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-new-haven-z7r9jz1aazdbw | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-new-york-z7r9jz1aazdbs | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-philadelphia-z7r9jz1aazdbv | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-worcester-z7r9jz1aazdbg | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-laval-17g8v0g6cubsshb | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-toronto-177zv0g62er1iat | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-royal-oak-z7r9jz1aazdbu | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-chicago-vvg18z_cnmg_i8 | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-madison-vvg1jz_cbaz-zj | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-nashville-z7r9jz1aazdbm | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sabaton-2026-vancouver-z7r9jz1a7-ojs | sabaton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-oberhausen-z698xzc2z16v0vue-v | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-hannover-z698xzc2z16vcpokjv | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-berlin-z698xzc2z16vovkbjo | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-boston-vvg17z_1njiezr | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-new-york-k7vgf_1s1uowe | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-philadelphia-z7r9jz1a70tke | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-national-harbor-17a8v0g61vjcef3 | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-pittsburgh-z7r9jz1a70t36 | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-chicago-vvg18z_1nj0ag4 | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-maplewood-z7r9jz1aava89 | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-omaha-17fzv0g61sq6aec | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beartooth-2026-oberhausen-z698xzc2z16voyj3up | beartooth | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stella-lefty-2026-san-francisco-z7r9jz1a70epk | stella-lefty | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stella-lefty-2026-west-hollywood-z7r9jz1a70e4e | stella-lefty | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stella-lefty-2026-los-angeles-z7r9jz1a70sod | stella-lefty | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stella-lefty-2026-phoenix-z7r9jz1a70tgw | stella-lefty | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stella-lefty-2026-houston-g5diz_1ymrkkp | stella-lefty | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stella-lefty-2026-atlanta-vvg1zz_1byaqd- | stella-lefty | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stella-lefty-2026-new-york-z7r9jz1a7pg08 | stella-lefty | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stella-lefty-2026-new-york-k7vgf_1dgeulr | stella-lefty | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stella-lefty-2026-boston-z7r9jz1a70eoz | stella-lefty | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tobymac-2026-columbia-vvg1bz_1xth3vu | tobymac | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tobymac-2026-cleveland-vvg1fz_1raogqa | tobymac | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tobymac-2026-greensboro-g5evz_1nayk4t | tobymac | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-andrea-bocelli-2026-morrison-z7r9jz1a7-zq4 | andrea-bocelli | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-andrea-bocelli-2026-morrison-z7r9jz1a7oy3p | andrea-bocelli | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-missio-2026-phoenix-z7r9jz1aaziv4 | missio | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-missio-2026-san-diego-vvg1iz_8m2p9ef | missio | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-missio-2026-salt-lake-city-z7r9jz1aazivp | missio | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-missio-2026-denver-g5vzz_8l-vdn4 | missio | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-missio-2026-detroit-z7r9jz1aaziv8 | missio | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-missio-2026-toronto-1avzz_8gklvsj7l | missio | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-missio-2026-boston-vv177z_8gklypyp_ | missio | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-seattle-z7r9jz1a7jfoo | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-portland-z7r9jz1a7jfov | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-san-luis-obispo-z7r9jz1a7jfbx | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-aspen-z7r9jz1a7jfoj | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-boulder-z7r9jz1a7jffk | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-boston-z7r9jz1a7j4zs | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-chicago-vvg18z_c6jmind | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-minneapolis-z7r9jz1a7j3xd | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-milwaukee-z7r9jz1aazyfa | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-lexington-17aov0g6cdozqjd | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sylvan-esso-2026-atlanta-z7r9jz1a7pf-y | sylvan-esso | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sylvan-esso-2026-philadelphia-z7r9jz1a7pxvf | sylvan-esso | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sylvan-esso-2026-milwaukee-z7r9jz1a7pfos | sylvan-esso | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sylvan-esso-2026-minneapolis-z7r9jz1a7pfoy | sylvan-esso | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-blondshell-2026-portland-z7r9jz1a70e_4 | blondshell | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-michelle-branch-2026-salt-lake-city-z7r9jz1aav-qo | michelle-branch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trans-siberian-orchestra-2026-green-bay-z7r9jz1aavxjs | trans-siberian-orchestra | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trans-siberian-orchestra-2026-council-bluffs-vv17bz_8gkr7r5-j | trans-siberian-orchestra | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trans-siberian-orchestra-2026-cincinnati-1apzkffgkdggxqt | trans-siberian-orchestra | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trans-siberian-orchestra-2026-denver-g5vzz_o66yljp | trans-siberian-orchestra | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trans-siberian-orchestra-2026-salt-lake-city-z7r9jz1aavpc_ | trans-siberian-orchestra | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trans-siberian-orchestra-2026-wilkes-barre-vv17fz_8gku2vdcc | trans-siberian-orchestra | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-death-cab-for-cutie-2026-brussels-z698xzg2z1ayvwax | death-cab-for-cutie | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-death-cab-for-cutie-2026-chicago-vvg18z_cej4l_d | death-cab-for-cutie | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-psychedelic-furs-2026-riverside-vvg1iz_cbbunjv | the-psychedelic-furs | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-latto-2026-las-vegas-g5ezz_khrbusj | latto | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-john-summit-2026-las-vegas-z7r9jz1a7xbfk | john-summit | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-nashville-z7r9jz1a7pkok | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-new-york-k7vgf_uedf3n_ | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-montreal-17g8v0g6gp5n0pn | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-toronto-177zv0g6g9hzrkw | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-chicago-z7r9jz1a7pxq8 | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-minneapolis-z7r9jz1a7pko4 | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-englewood-z7r9jz1a7p-ji | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-seattle-z7r9jz1a7pxzs | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-vancouver-z7r9jz1a7pk0e | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-vancouver-z7r9jz1a7pa4e | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-portland-z7r9jz1a7p-q3 | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-los-angeles-vvg10z_gpwxv_j | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-los-angeles-vvg10z_udz2l-k | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-malcolm-todd-2026-denver-z7r9jz1a7pobe | malcolm-todd | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-malcolm-todd-2026-denver-z7r9jz1a7pk4i | malcolm-todd | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-malcolm-todd-2026-vancouver-z7r9jz1a7p87i | malcolm-todd | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-malcolm-todd-2026-portland-z7r9jz1a7p8vw | malcolm-todd | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-malcolm-todd-2026-oakland-g5vyz_gfww-6g | malcolm-todd | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-malcolm-todd-2026-san-diego-vvg1iz_gcici-d | malcolm-todd | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-malcolm-todd-2026-phoenix-17k8v0g6g538qi9 | malcolm-todd | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-malcolm-todd-2026-los-angeles-vvg10z_gcgtrwf | malcolm-todd | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-malcolm-todd-2026-los-angeles-vvg10z_gpovtcx | malcolm-todd | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-malcolm-todd-2026-los-angeles-vvg10z_gpomy2y | malcolm-todd | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dinosaur-jr-2026-solana-beach-z7r9jz1a7puxp | dinosaur-jr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dinosaur-jr-2026-menlo-park-z7r9jz1aazmfs | dinosaur-jr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dinosaur-jr-2026-portland-z7r9jz1a7pu-m | dinosaur-jr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dinosaur-jr-2026-seattle-vvg1hz_ul9nqcx | dinosaur-jr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dinosaur-jr-2026-salt-lake-city-z7r9jz1a7pmzv | dinosaur-jr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dinosaur-jr-2026-denver-z7r9jz1a7pu0p | dinosaur-jr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dinosaur-jr-2026-houston-g5diz_uj-6tws | dinosaur-jr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dinosaur-jr-2026-san-antonio-z7r9jz1a7j7j_ | dinosaur-jr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dinosaur-jr-2026-new-orleans-z7r9jz1a7pu-o | dinosaur-jr | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-charli-xcx-2026-las-vegas-z7r9jz1a7p8v- | charli-xcx | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-doja-cat-2026-las-vegas-z7r9jz1a7js4u | doja-cat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-metallica-2026-las-vegas-1a9zko4gkdtfc4w | metallica | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-metallica-2026-las-vegas-1a9zko4gkdtfc4g | metallica | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-metallica-2026-las-vegas-1fayv048rvz72a6e | metallica | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-metallica-2026-las-vegas-1fayv048rvz72a6k | metallica | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-metallica-2026-las-vegas-1fayv048rez72a62 | metallica | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-metallica-2026-las-vegas-1fayv048rez72afa | metallica | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-five-finger-death-punch-2026-huntsville-z7r9jz1a7ooob | five-finger-death-punch | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trivium-2026-san-antonio-z7r9jz1aazdco | trivium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sabaton-2026-loveland-z7r9jz1a7-ojz | sabaton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-missio-2026-san-francisco-z7r9jz1aazja_ | missio | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sylvan-esso-2026-asheville-z7r9jz1a7pajj | sylvan-esso | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sylvan-esso-2026-asheville-z7r9jz1a7paje | sylvan-esso | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-trans-siberian-orchestra-2026-colorado-springs-z7r9jz1aavnz9 | trans-siberian-orchestra | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-foy-vance-2026-los-angeles-z7r9jz1a7-9fp | foy-vance | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-foy-vance-2026-los-angeles-z7r9jz1a7--kd | foy-vance | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-foy-vance-2026-portland-z7r9jz1aavffz | foy-vance | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-foy-vance-2026-seattle-vvg1hz_7scn270 | foy-vance | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-foy-vance-2026-boise-g5vzz_akyqnb8 | foy-vance | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-foy-vance-2026-englewood-z7r9jz1a7--ke | foy-vance | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tommy-emmanuel-2026-anchorage-z7r9jz1a7pdjf | tommy-emmanuel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dylan-scott-2026-dallas-z7r9jz1aavsep | dylan-scott | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-san-francisco-g5vyz_gntwbu0 | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-seattle-z7r9jz1a70p_0 | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-vancouver-1av7z_agkmsrf76 | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-detroit-vv1afzk39gkeeybaa | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-toronto-1avzz_agki7dtkh | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-ottawa-1ad7z_agkivxxic | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-brooklyn-k7vgf_ad7j_qa | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-philadelphia-vv17fz_agkycvjx3 | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-washington-1avfz_agkmvpzjt | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-atlanta-z7r9jz1a70p_n | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-new-orleans-g5viz_aeqhsnh | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-dallas-vvg1yz_161iqqj | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-grand-rapids-z7r9jz1a70vjk | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-savannah-vvg1zz_fxgmnus | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-greenville-g5evz_a5lvwt0 | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-nashville-g5vizbum8x11w | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-nashville-g5vizbubiwctj | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-knoxville-g5viz_ae91dt_ | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-birmingham-1aozk38gkdpv4cc | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-baton-rouge-z7r9jz1a70vj6 | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-bossier-city-z7r9jz1a70vjf | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-jonesboro-g5viz_f5t3whv | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-red-clay-strays-2026-atlanta-vvg1zz_7rkxyy- | the-red-clay-strays | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-beverly-z7r9jz1a7pyjj | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-florence-17aov0g6gj3vrxt | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-greensburg-z7r9jz1aazman | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-wheeling-z7r9jz1aav9u8 | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-nashville-vvg1fz_gmyo5fy | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-la-vista-17fzv0g6gnabvqc | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-des-moines-vvg1bz_gwkrfot | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-kansas-city-vvg1bz_gsftuwt | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-oklahoma-city-z7r9jz1a7px8p | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-las-vegas-z7r9jz1a7pxak | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-napa-g5vyz_gnjfn19 | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-anaheim-vvg10z_grix-n9 | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-tucson-z7r9jz1a7pxk_ | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-daughtry-2026-san-antonio-g5diz_gsupj1v | daughtry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-foy-vance-2026-san-francisco-z7r9jz1aae4_v | foy-vance | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-too-many-zooz-2026-buffalo-z7r9jz1aav60y | too-many-zooz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fontaines-d-c-2026-madrid-z698xz2qz1k__7ko4 | fontaines-d-c | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fontaines-d-c-2026-barcelona-z698xz2qz16vvp4sps | fontaines-d-c | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-riley-green-2026-nashville-z7r9jz1aaekfy | riley-green | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-niall-horan-2026-hamburg-z698xzc2z1ka-fjkp | niall-horan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-niall-horan-2026-berlin-z698xzc2z16vvx0w-e | niall-horan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shakira-2026-madrid-z698xz2qz16evp_eqp | shakira | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-neighbourhood-2026-san-francisco-g5vyzbgd1f1iu | the-neighbourhood | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-neighbourhood-2026-inglewood-vv170zbggkzetq9z | the-neighbourhood | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-neighbourhood-2026-atlanta-vvg1zz_73eik7i | the-neighbourhood | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-neighbourhood-2026-orlando-1axzkoogkembvjl | the-neighbourhood | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-neighbourhood-2026-kansas-city-vv17bz_7gkr3ru0p | the-neighbourhood | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-neighbourhood-2026-chicago-vv1a7zkoagkdxvkbx | the-neighbourhood | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-neighbourhood-2026-detroit-vv17oz_7gkwiaino | the-neighbourhood | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-neighbourhood-2026-brooklyn-1ayzkoagkdftezg | the-neighbourhood | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-neighbourhood-2026-brooklyn-15dzz_aozvwft | the-neighbourhood | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-staind-2026-phoenix-1av0z_dgku63v-5 | staind | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-staind-2026-albuquerque-g5vzz_dsirnej | staind | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dylan-gossett-2026-waco-z7r9jz1a7jdak | dylan-gossett | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dylan-gossett-2026-pittsburgh-17aov0g6u5ijrxe | dylan-gossett | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dylan-gossett-2026-apopka-z7r9jz1a7ps7y | dylan-gossett | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morat-2026-pamplona-iruna-z698xz2qz16voojza6 | morat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sienna-spiro-2026-salt-lake-city-z7r9jz1aaef49 | sienna-spiro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-latto-2026-boston-z7r9jz1aae_7z | latto | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-def-leppard-2026-hollywood-vvg1vz_5sqbrak | def-leppard | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-seattle-z7r9jz1a70u7s | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-portland-z7r9jz1a70i8e | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-san-francisco-z7r9jz1a70i80 | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-los-angeles-z7r9jz1a70uao | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-los-angeles-z7r9jz1a70ua4 | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-tucson-z7r9jz1a70ioy | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-dallas-vvg1yz_1tobhle | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-houston-g5diz_1ucylhw | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-nashville-g5viz_1mfi-bc | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-atlanta-vvg1zz_1d2p0tb | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-washington-17a8v0g61sa7y8c | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-new-york-z7r9jz1a70u7_ | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-brooklyn-z7r9jz1a70uez | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-boston-vvg17z_1mkpkh2 | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-providence-z7r9jz1a7p0b9 | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-toronto-177zv0g659n9upv | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tyla-2026-oslo-z698xzb_z16v-8-pb8 | tyla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sabaton-2026-houston-g5dizbwlrp709 | sabaton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sabaton-2026-san-antonio-z7r9jz1a7jk4v | sabaton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sabaton-2026-phoenix-1av0zbwgkrn_kuq | sabaton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sabaton-2026-omaha-1aozkgigkedlvji | sabaton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sabaton-2026-milwaukee-vv17jzbvgkusja2a | sabaton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sabaton-2026-minneapolis-vv1akzkgtgkd2vkhk | sabaton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sabaton-2026-chicago-vv178zbwgkltpkse | sabaton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sabaton-2026-waukee-1a-zkgtgkdjdyyw | sabaton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fkj-2026-k-benhavn-v-z698xzc4z16vvpef0i | fkj | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fkj-2026-praha-1-z698xzu0z16v7kp8r6 | fkj | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-psychedelic-furs-2026-rocklin-z7r9jz1a7--1k | the-psychedelic-furs | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-psychedelic-furs-2026-napa-g5vyz_aulujn5 | the-psychedelic-furs | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-psychedelic-furs-2026-menlo-park-z7r9jz1a7p90y | the-psychedelic-furs | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-psychedelic-furs-2026-menlo-park-z7r9jz1a7p9pd | the-psychedelic-furs | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-psychedelic-furs-2026-fresno-g5vyz_aupip7f | the-psychedelic-furs | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-psychedelic-furs-2026-del-mar-vvg1iz_a3sju3n | the-psychedelic-furs | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-psychedelic-furs-2026-san-luis-obispo-z7r9jz1a7-o8k | the-psychedelic-furs | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-psychedelic-furs-2026-phoenix-z7r9jz1a70kx4 | the-psychedelic-furs | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-josiah-queen-2026-westlake-village-rz7hnez1afuekf | josiah-queen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-josiah-queen-2026-trinity-rz7hnez1afuea0 | josiah-queen | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-too-many-zooz-2026-ottawa-rz7hnez1af1e8f | too-many-zooz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-amble-2026-phoenix-rz7hnez1afk4vf | amble | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fontaines-d-c-2026-praha-7-z698xzu0z16vouudjv | fontaines-d-c | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fontaines-d-c-2026-oslo-z698xzb_z16vftpojp | fontaines-d-c | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-warren-zeiders-2026-oslo-z698xzb_z16v4v_kce | warren-zeiders | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rod-wave-2026-columbus-vvg1fz_u68l-x- | rod-wave | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rod-wave-2026-brooklyn-17gzv0g6uz2i9rf | rod-wave | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rod-wave-2026-brooklyn-17gzv0g6uhl8aq4 | rod-wave | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rod-wave-2026-charlotte-g5evz_uk3_hwq | rod-wave | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rod-wave-2026-orlando-17fov0g6uhspnas | rod-wave | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rod-wave-2026-sunrise-z7r9jz1a7ppag | rod-wave | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rod-wave-2026-sunrise-z7r9jz1aazfq4 | rod-wave | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rod-wave-2026-atlanta-vvg1zz_uzryhlw | rod-wave | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rod-wave-2026-atlanta-vvg1zz_uqszfce | rod-wave | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-uicideboy-2026-austin-g5diz_6rfioeh | uicideboy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-uicideboy-2026-new-orleans-g5viz_6roljgm | uicideboy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-uicideboy-2026-atlanta-vvg1zz_6rspgk8 | uicideboy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-uicideboy-2026-sunrise-z7r9jz1a7xzpd | uicideboy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-charlotte-g5evz_83vdq5d | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-miami-vvg1vz_8pw-pfe | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-tampa-vvg1vz_8uxpnex | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-atlanta-vvg1zz_2x4siub | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-atlanta-vvg1zz_83dtnfh | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-nashville-g5viz_2xpzbxl | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-irving-vvg1yz_8n-3vdr | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-austin-g5diz_8pb91k2 | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-sugar-land-z7r9jz1aazj8f | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-morrison-z7r9jz1aazj84 | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-las-vegas-169zkfdovza26a51 | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-san-diego-vvg1iz_8prddbi | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-san-francisco-g5vyz_8boyp-m | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-steve-lacy-2026-san-francisco-g5vyz_8bk7kme | steve-lacy | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-madison-z7r9jz1a700fm | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-saint-paul-z7r9jz1a70xpt | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-oklahoma-city-vvg1yz_1hjjehy | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-denver-g5vzz_1xqviwv | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-salt-lake-city-z7r9jz1a70x_g | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-las-vegas-z7r9jz1a70x-e | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-calgary-1778v0g61djnfzx | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-vancouver-1778v0g61badswr | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-san-jose-g5vyz_1dhcziz | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-phoenix-17k8v0g61xa1k9d | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-smashing-pumpkins-2026-inglewood-vvg10z_1t5e4o_ | the-smashing-pumpkins | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fuerza-regida-2026-bakersfield-z7r9jz1aazpuu | fuerza-regida | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fuerza-regida-2026-bakersfield-z7r9jz1aavaxk | fuerza-regida | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fuerza-regida-2026-fresno-g5vyz_89-ysvr | fuerza-regida | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fuerza-regida-2026-fresno-g5vyz_8kys-gg | fuerza-regida | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fuerza-regida-2026-west-valley-city-g5vzz_8qlaba8 | fuerza-regida | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fuerza-regida-2026-morrison-z7r9jz1aazpuz | fuerza-regida | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-fuerza-regida-2026-morrison-z7r9jz1aazt0f | fuerza-regida | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-eagles-2026-las-vegas-1a9zk37gkdxvozi | eagles | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-biloxi-g5viz_19l6he3 | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-birmingham-17fzv0g61p_lkay | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-sunrise-z7r9jz1a70_73 | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-atlanta-vvg1zz_1p_clel | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-nashville-g5viz_141b_9f | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-louisville-z7r9jz1a70f_w | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-baltimore-17a8v0g61kp2ris | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-newark-vvg1fz_197dnkr | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-philadelphia-17gzv0g61p0-ppk | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-providence-vvg17z_1fuwpyc | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-detroit-vvg1oz_13slngw | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-toronto-177zv0g6110gajo | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-wilkes-barre-z7r9jz1a70abw | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-uniondale-k7vgf_1ka_zph | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-boston-vvg17z_19ipadt | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-cleveland-z7r9jz1a70_7k | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-saint-louis-vvg1bz_1qqkifj | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-houston-z7r9jz1a70_fz | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-dallas-vvg1yz_14w7vrn | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-denver-g5vzz_1kxjfbe | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-anaheim-vvg10z_1q4chn3 | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-journey-2026-las-vegas-z7r9jz1a70_7f | journey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-leon-bridges-2026-miami-z7r9jz1aaeaqz | leon-bridges | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lionel-richie-2026-las-vegas-17ayv0g62k5zuj3 | lionel-richie | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lionel-richie-2026-las-vegas-17ayv0g62k5zcj9 | lionel-richie | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-earth-wind-fire-2026-las-vegas-1a9zkopgkdlk3fc | earth-wind-fire | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-earth-wind-fire-2026-las-vegas-1a9zkopgkdlfwft | earth-wind-fire | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-earth-wind-fire-2026-las-vegas-1a9zkopgkdlawfd | earth-wind-fire | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-earth-wind-fire-2026-las-vegas-1a9zkopgkdlge4b | earth-wind-fire | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-earth-wind-fire-2026-las-vegas-1a9zkopgkdlu34n | earth-wind-fire | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-earth-wind-fire-2026-las-vegas-1a9zkopgkdlc34z | earth-wind-fire | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-earth-wind-fire-2026-las-vegas-1a9zkopgkdl23po | earth-wind-fire | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-santana-2026-las-vegas-17ayv0g6ck1cz73 | santana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-santana-2026-las-vegas-17ayv0g6ck18f79 | santana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-santana-2026-las-vegas-17ayv0g6ck1oi7r | santana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-santana-2026-las-vegas-17ayv0g6ck1fb7i | santana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gorillaz-2026-austin-g5diz_ar2gvot | gorillaz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gorillaz-2026-fort-worth-vvg1yz_dxo-e0o | gorillaz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gorillaz-2026-denver-g5vzz_amqia8m | gorillaz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gorillaz-2026-salt-lake-city-z7r9jz1a7-9ai | gorillaz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gorillaz-2026-inglewood-vv170z_agkmi0jmt | gorillaz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gorillaz-2026-san-diego-vvg1iz_ai_rrcv | gorillaz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gorillaz-2026-oakland-g5vyz_allhhol | gorillaz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gorillaz-2026-portland-vvg1hz_anwqdfp | gorillaz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gorillaz-2026-seattle-vvg1hz_aeloqv3 | gorillaz | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-weezer-2026-houston-z7r9jz1a7-mum | weezer | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-weezer-2026-austin-g5diz_kmlrxx1 | weezer | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-weezer-2026-san-diego-vvg1iz_kucq_7i | weezer | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-weezer-2026-las-vegas-z7r9jz1a7-muy | weezer | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-weezer-2026-los-angeles-g5eyz_ku9s8xi | weezer | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ella-langley-2026-des-moines-z7r9jz1a7pwkk | ella-langley | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ella-langley-2026-lincoln-vvg1bz_u6bp0me | ella-langley | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ella-langley-2026-saint-paul-z7r9jz1a7ppo7 | ella-langley | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mana-2026-portland-vvg1hzbmka2ayz | mana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mana-2026-rosemont-vv167zkuuokza2adc5 | mana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mana-2026-houston-z7r9jz1a7rbk4 | mana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mana-2026-austin-g5dizbmoaqckm | mana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-cleveland-z7r9jz1aazw4y | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-rosemont-vv178z_8gkymmwt7 | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-toronto-1avzz_ogkui9hto | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-pittsburgh-1avbz_8gky0yxyy | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-saint-paul-z7r9jz1aazwba | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-kansas-city-vv17bz_8gkbffbsf | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-nashville-g5viz_8vksnah | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-houston-z7r9jz1aavxjk | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-austin-g5diz_8vesk58 | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-san-francisco-g5vyz_8sbxulz | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jonas-brothers-2026-sacramento-g5vyz_8sde9yz | jonas-brothers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morat-2026-valencia-z698xz2qz1aofa18 | morat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morat-2026-sevilla-z698xz2qz16vb7goa0 | morat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morat-2026-madrid-z698xz2qz1kv97no3 | morat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morat-2026-madrid-z698xz2qz16vao-oox | morat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morat-2026-madrid-z698xz2qz16v0v0ypz | morat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ye-2026-houston-g5diz_osqzjfe | ye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ye-2026-arlington-z7r9jz1aav0vv | ye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ye-2026-glendale-z7r9jz1aav08u | ye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-kevin-gates-2026-nashville-g5viz_kuq0g54 | kevin-gates | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brand-new-2026-boston-z7r9jz1a7pwfs | brand-new | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brand-new-2026-boston-z7r9jz1a7ps_m | brand-new | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brand-new-2026-newport-z7r9jz1aaz_o7 | brand-new | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brand-new-2026-atlanta-z7r9jz1a7pyrk | brand-new | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brand-new-2026-hollywood-vvg1vz_gl6rgiu | brand-new | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brand-new-2026-independence-vvg1bz_uefy4ji | brand-new | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brand-new-2026-grand-prairie-z7r9jz1a7pijy | brand-new | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brand-new-2026-denver-z7r9jz1a7ptjo | brand-new | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brand-new-2026-las-vegas-z7r9jz1a7jdfs | brand-new | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brand-new-2026-san-francisco-g5vyz_ghzwhnz | brand-new | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-kacey-musgraves-2026-los-angeles-z7r9jz1a70kau | kacey-musgraves | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-kacey-musgraves-2026-los-angeles-z7r9jz1a70kag | kacey-musgraves | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-kacey-musgraves-2026-oakland-z7r9jz1a70kkf | kacey-musgraves | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-kacey-musgraves-2026-seattle-vvg1hz_al3e8eo | kacey-musgraves | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-kacey-musgraves-2026-seattle-vvg1hz_awrtnmb | kacey-musgraves | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-knocked-loose-2026-nashville-z7r9jz1a7pd4s | knocked-loose | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-knocked-loose-2026-kansas-city-vvg1bz_5nc5gbq | knocked-loose | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-knocked-loose-2026-mesa-z7r9jz1a70yjo | knocked-loose | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-knocked-loose-2026-los-angeles-z7r9jz1a70yjs | knocked-loose | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-knocked-loose-2026-san-diego-vvg1iz_5_l1ogs | knocked-loose | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-knocked-loose-2026-salt-lake-city-g5vzz_53unjyf | knocked-loose | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-knocked-loose-2026-denver-g5vzz_5nhwfmo | knocked-loose | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-knocked-loose-2026-austin-g5diz_5qpgquo | knocked-loose | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-chris-stapleton-2026-lincoln-vv1akzk8pgkdqln9v | chris-stapleton | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-phoebe-bridgers-2026-salt-lake-city-z7r9jz1a7pa_0 | phoebe-bridgers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bryson-tiller-2026-portland-vvg1hz_5po9bdo | bryson-tiller | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-arcangel-2026-fairfax-17a8v0g61uycyrn | arcangel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-arcangel-2026-wallingford-g5vvz_197pihv | arcangel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-arcangel-2026-philadelphia-vvg1fz_1skmms5 | arcangel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-arcangel-2026-boston-vvg17z_1mzt4ek | arcangel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-arcangel-2026-rosemont-vvg18z_1u8np3l | arcangel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-arcangel-2026-houston-g5diz_53je_pf | arcangel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-arcangel-2026-denver-g5vzz_1bwrqu_ | arcangel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-arcangel-2026-inglewood-vvg1iz_1r3weok | arcangel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-arcangel-2026-san-jose-g5vyz_1s5ejmh | arcangel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-garth-brooks-2026-tulsa-1aozkfugkd8c0en | garth-brooks | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-garth-brooks-2026-tulsa-1aozkfugkdlv4l0 | garth-brooks | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-garth-brooks-2026-tulsa-1aozkfugkdlmpx_ | garth-brooks | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-garth-brooks-2026-seattle-vvg1hz_fstanbp | garth-brooks | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-morat-2026-madrid-z698xz2qz16vqfvsuz | morat | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stevie-wonder-2026-fornebu-z698xzb_z1k03fkoa | stevie-wonder | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stevie-wonder-2026-stockholm-z698xzq2z16vqozokb | stevie-wonder | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stevie-wonder-2026-hannover-z698xzc2z16v78zovo | stevie-wonder | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stevie-wonder-2026-amsterdam-z698xzbpz16vcpofak | stevie-wonder | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stevie-wonder-2026-new-york-g5diz_gpossvv | stevie-wonder | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-stevie-wonder-2026-chicago-vv1a7zkfngkd8ke_p | stevie-wonder | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lil-wayne-2026-knoxville-g5viz_kqar_ob | lil-wayne | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lil-wayne-2026-greenville-g5evz_6d5sngf | lil-wayne | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tom-jones-2026-las-vegas-17ayv0g61xuaqyn | tom-jones | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tom-jones-2026-las-vegas-17ayv0g61xukqbd | tom-jones | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tom-jones-2026-las-vegas-17ayv0g61xu61b0 | tom-jones | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tom-jones-2026-los-angeles-vvg10z_58xadko | tom-jones | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tom-jones-2026-highland-z7r9jz1a7p6r4 | tom-jones | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-tom-jones-2026-wheatland-g5vyz_1uw3ukc | tom-jones | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-a-boogie-wit-da-hoodie-2026-belmont-park-1adzz_8gkuljdyg | a-boogie-wit-da-hoodie | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-a-boogie-wit-da-hoodie-2026-belmont-park-17gzv0g6ctu4ij2 | a-boogie-wit-da-hoodie | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-a-boogie-wit-da-hoodie-2026-boston-vv1a8vpgbgauu_ra | a-boogie-wit-da-hoodie | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-a-boogie-wit-da-hoodie-2026-philadelphia-vv1aezkfygkeinqmd | a-boogie-wit-da-hoodie | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zach-top-2026-lafayette-g5viz_52-gfk2 | zach-top | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zach-top-2026-rogers-g5viz_5ulwxbq | zach-top | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zach-top-2026-duluth-vvg1zz_5pbvq93 | zach-top | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zach-top-2026-nashville-g5viz_g6sznnj | zach-top | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-katseye-2026-belmont-park-17gzv0g61mqcddn | katseye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-katseye-2026-montreal-17g8v0g61xoe95k | katseye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-katseye-2026-hamilton-177zv0g61i6mwwe | katseye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-katseye-2026-dallas-vvg1yz_1jrlmao | katseye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-katseye-2026-las-vegas-z7r9jz1a70ouv | katseye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-katseye-2026-oakland-g5vyz_1m-ew1q | katseye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-katseye-2026-los-angeles-g5eyz_1rkf-rx | katseye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-katseye-2026-los-angeles-g5eyz_52cssfl | katseye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-katseye-2026-phoenix-17k8v0g61m4tf9t | katseye | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ricky-martin-2026-thackerville-z7r9jz1a7jax9 | ricky-martin | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ricky-martin-2026-las-vegas-17ayv0g6ubm5h5l | ricky-martin | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ricky-martin-2026-las-vegas-17ayv0g6ubmuh5y | ricky-martin | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ricky-martin-2026-temecula-vvg1iz_g21wliz | ricky-martin | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ty-myers-2026-pikeville-1apzkovgkdxnmip | ty-myers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ty-myers-2026-austin-g5diz_kuopazl | ty-myers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-ty-myers-2026-fort-worth-vvg1yz_61djqel | ty-myers | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dan-shay-2026-dallas-vvg1yz_1thoo6h | dan-shay | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dan-shay-2026-maryland-heights-vvg1bz_1udxnrk | dan-shay | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dan-shay-2026-denver-g5vzz_1dezhf3 | dan-shay | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dan-shay-2026-salt-lake-city-z7r9jz1a70jp0 | dan-shay | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dan-shay-2026-phoenix-17k8v0g61dxzizm | dan-shay | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dan-shay-2026-mountain-view-g5vyz_1wl9ah6 | dan-shay | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beabadoobee-2026-inglewood-vvg10z_ucyohlw | beabadoobee | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beabadoobee-2026-san-diego-vvg1iz_u3myfkf | beabadoobee | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beabadoobee-2026-oakland-g5vyz_ufp_rvl | beabadoobee | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beabadoobee-2026-vancouver-1778v0g6u5paqr- | beabadoobee | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beabadoobee-2026-seattle-vvg1hz_u_uadg3 | beabadoobee | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beabadoobee-2026-greenwich-z7r9jz1a7ps_a | beabadoobee | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dave-matthews-band-2026-madison-z7r9jz1aazj8x | dave-matthews-band | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dave-matthews-band-2026-chicago-vvg18z_cde9wdz | dave-matthews-band | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dave-matthews-band-2026-baltimore-1ka8vpevgauw1qw | dave-matthews-band | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dave-matthews-band-2026-new-york-g5diz_2njdtfa | dave-matthews-band | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-garth-brooks-2026-seattle-vvg1hz_4dkzhpm | garth-brooks | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-los-tigres-del-norte-2026-glendale-1fk8v0p7atz785ae | los-tigres-del-norte | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-los-tigres-del-norte-2026-san-diego-z7r9jz1a7-p4f | los-tigres-del-norte | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-los-tigres-del-norte-2026-columbus-z7r9jz1a7ofo9 | los-tigres-del-norte | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-los-tigres-del-norte-2026-detroit-vv1kezv0jiga2jpfm | los-tigres-del-norte | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-chicks-2026-seattle-vvg1hz_52n3-el | the-chicks | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-chicks-2026-san-francisco-g5vyz_5k9t5fo | the-chicks | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-chicks-2026-san-francisco-g5vyz_5kbz5fl | the-chicks | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-the-chicks-2026-hollywood-vvg10z_5rao7bc | the-chicks | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-young-miko-2026-san-antonio-g5diz_f5slxer | young-miko | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-young-miko-2026-houston-z7r9jz1a7x73v | young-miko | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-young-miko-2026-miami-vvg1vz_fchiqhv | young-miko | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-young-miko-2026-orlando-1axzk3dgkeha7uv | young-miko | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-young-miko-2026-atlanta-vvg1zz_f1gfmts | young-miko | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-young-miko-2026-charlotte-g5evz_fffmq2n | young-miko | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-young-miko-2026-philadelphia-1ayzk3egkdcdzmm | young-miko | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-young-miko-2026-brooklyn-16dzz_f13g7dsys | young-miko | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zac-brown-band-2026-minneapolis-z7r9jz1a7owqo | zac-brown-band | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zac-brown-band-2026-sioux-falls-z7r9jz1a7owq_ | zac-brown-band | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zac-brown-band-2026-buffalo-k7vgf_dh65dyo | zac-brown-band | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zac-brown-band-2026-lincoln-vv16kzk8wakzacfeeu | zac-brown-band | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zac-brown-band-2026-des-moines-z7r9jz1a7osk3 | zac-brown-band | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-zac-brown-band-2026-rosemont-vv1a7zk8sgkdldbon | zac-brown-band | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-grand-rapids-vvg1oz_gxwrjxj | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-pittsburgh-z7r9jz1a7p_ae | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-royal-oak-z7r9jz1a7p_ad | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-montreal-17g8v0g6gxey070 | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-ottawa-17g8v0g6gwupswm | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-toronto-177zv0g6gwdvb1r | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-boston-vvg17z_gmbz9_j | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-sayreville-z7r9jz1a7p_a7 | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-new-york-k7vgf_gnebmkt | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-baltimore-17a8v0g6gxtb5eg | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-charlotte-g5evz_gnuzybg | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sleeping-with-sirens-2026-atlanta-z7r9jz1a7p_aa | sleeping-with-sirens | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-chayanne-2026-miami-vvg1vz_kt0yodw | chayanne | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-chayanne-2026-tampa-vvg1vz_km8pku0 | chayanne | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-chayanne-2026-orlando-1aefz_kgkwoqkla | chayanne | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-cece-winans-2026-duluth-vvg1zz_a3epgc8 | cece-winans | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-cece-winans-2026-new-orleans-g5viz_a29lq83 | cece-winans | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-cece-winans-2026-orlando-16xzkokj9za57fca | cece-winans | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-cece-winans-2026-north-charleston-g5evz_a3s0b-f | cece-winans | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-cece-winans-2026-tampa-vvg1vz_a3ceusx | cece-winans | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-cece-winans-2026-jacksonville-1kfov047gag6hdu | cece-winans | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gavin-adcock-2026-knoxville-z7r9jz1a7-yuw | gavin-adcock | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gavin-adcock-2026-cary-z7r9jz1a7-y8f | gavin-adcock | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gavin-adcock-2026-charlotte-g5evz_kjjq1qk | gavin-adcock | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gavin-adcock-2026-savannah-vvg1zz_kjxemhw | gavin-adcock | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gavin-adcock-2026-estero-vvg1vz_kjvgfqs | gavin-adcock | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gavin-adcock-2026-reading-vv1aezkotgkeivbwv | gavin-adcock | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gavin-adcock-2026-detroit-z7r9jz1a7-yus | gavin-adcock | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gavin-adcock-2026-grand-rapids-z7r9jz1a7-yut | gavin-adcock | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mico-2026-brooklyn-rz7hnez1afcpa7 | mico | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-garth-brooks-2026-seattle-vvg1hz_4dkkd9j | garth-brooks | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beck-2026-washington-1avfz_fgkdleutu | beck | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beck-2026-durham-g5evz_fbugjju | beck | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beck-2026-asheville-g5evz_ftjugdd | beck | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beck-2026-atlanta-vvg1zz_fbor4w0 | beck | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beck-2026-nashville-g5viz_kspxnlj | beck | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beck-2026-spokane-z7r9jz1aae87y | beck | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beck-2026-seattle-vvg1hz_3rxx2pm | beck | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-beck-2026-portland-z7r9jz1a7xffk | beck | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-turnpike-troubadours-2026-saint-augustine-z7r9jz1a7-v0a | turnpike-troubadours | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-turnpike-troubadours-2026-clearwater-z7r9jz1a7-ga_ | turnpike-troubadours | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-billy-strings-2026-baltimore-1avfz_6gkmktg1d | billy-strings | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-cristian-castro-2026-el-paso-vvg1yz_adzeyjf | cristian-castro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-cristian-castro-2026-san-diego-z7r9jz1a7-80a | cristian-castro | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-treaty-oak-revival-2026-corpus-christi-z7r9jz1a70e78 | treaty-oak-revival | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-treaty-oak-revival-2026-the-woodlands-g5diz_1panpuq | treaty-oak-revival | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-treaty-oak-revival-2026-tulsa-1aezz_3x88ozdgea | treaty-oak-revival | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-barry-manilow-2026-las-vegas-17ayvxg62dw4juo | barry-manilow | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-barry-manilow-2026-las-vegas-17ayvxg62dwpuu0 | barry-manilow | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-barry-manilow-2026-las-vegas-17ayvxg62dw9jut | barry-manilow | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-barry-manilow-2026-las-vegas-17ayvxg62dwbkui | barry-manilow | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-koe-wetzel-2026-morrison-z7r9jz1a7-0gf | koe-wetzel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-koe-wetzel-2026-lubbock-z7r9jz1a7-jaw | koe-wetzel | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-victoria-monet-2026-atlanta-z7r9jz1aavpbj | victoria-monet | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-victoria-monet-2026-fort-lauderdale-z7r9jz1aavpbe | victoria-monet | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-victoria-monet-2026-tampa-vvg1vz_3nvhqgr | victoria-monet | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-victoria-monet-2026-boston-vv1avzkfpgkdybxe- | victoria-monet | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-victoria-monet-2026-detroit-vv1afzkfegkdcyvij | victoria-monet | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-victoria-monet-2026-milwaukee-vv1kjz_3f4g7vnwv | victoria-monet | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-victoria-monet-2026-chicago-vv1k8z_3bag7xjoo | victoria-monet | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-victoria-monet-2026-toronto-1a8zkf-gkdrpzii | victoria-monet | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-victoria-monet-2026-pittsburgh-1apzkftgkexngtr | victoria-monet | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-victoria-monet-2026-new-york-g5diz_3c1vwav | victoria-monet | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jon-pardi-2026-biloxi-g5viz_ctexxwa | jon-pardi | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jon-pardi-2026-macon-vvg1zz_cbiziyi | jon-pardi | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jon-pardi-2026-laredo-g5diz_ctprcyh | jon-pardi | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jon-pardi-2026-corpus-christi-z7r9jz1aazdpk | jon-pardi | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jon-pardi-2026-round-rock-z7r9jz1aazd8o | jon-pardi | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brandi-carlile-2026-portland-z7r9jz1aaea4m | brandi-carlile | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brandi-carlile-2026-milwaukee-z7r9jz1aaeajv | brandi-carlile | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brandi-carlile-2026-milwaukee-z7r9jz1aaeaje | brandi-carlile | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brandi-carlile-2026-louisville-1apzkfugkdjvl2t | brandi-carlile | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brandi-carlile-2026-louisville-1apzkfugkdjal8x | brandi-carlile | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-brandi-carlile-2026-kansas-city-vv1akzkfzgkd6vlxs | brandi-carlile | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-little-big-town-2026-san-antonio-z7r9jz1a7p8a_ | little-big-town | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-little-big-town-2026-houston-g5diz_g2cmeda | little-big-town | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-little-big-town-2026-dallas-vvg1yz_g1nt6fw | little-big-town | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-little-big-town-2026-chicago-vvg1jz_gohfssb | little-big-town | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-little-big-town-2026-detroit-vvg1oz_g9neqkq | little-big-town | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-little-big-town-2026-toronto-177zv0g6g2_mkrp | little-big-town | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-shaboozey-2026-los-angeles-z7r9jz1a70kpt | shaboozey | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-illenium-2026-las-vegas-z7r9jz1aaz7qs | illenium | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bryan-adams-2026-las-vegas-17ayv0g62mraf38 | bryan-adams | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bryan-adams-2026-las-vegas-17ayv0g62mr173- | bryan-adams | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-bryan-adams-2026-las-vegas-17ayv0g62mr1v3m | bryan-adams | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-marc-anthony-2026-las-vegas-1a9zk3vgkdfccwq | marc-anthony | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-marc-anthony-2026-las-vegas-1a9zk3vgkdf2mwm | marc-anthony | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-calvin-harris-2026-las-vegas-z7r9jz1aav9ui | calvin-harris | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-calvin-harris-2026-las-vegas-z7r9jz1aav9um | calvin-harris | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-air-supply-2026-easton-z7r9jz1a70afy | air-supply | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-air-supply-2026-stamford-g5vvz_axiecx- | air-supply | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-air-supply-2026-orlando-z7r9jz1aazdae | air-supply | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-air-supply-2026-clearwater-z7r9jz1a7paou | air-supply | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-air-supply-2026-jacksonville-z7r9jz1a70eoz | air-supply | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-foreigner-2026-lincoln-g5vyz_66kfcgc | foreigner | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-black-stone-cherry-2026-milwaukee-z7r9jz1aae8ot | black-stone-cherry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-black-stone-cherry-2026-omaha-z7r9jz1aae8_- | black-stone-cherry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-black-stone-cherry-2026-nashville-z7r9jz1aaeapk | black-stone-cherry | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sting-2026-cincinnati-1apzko9gkelizys | sting | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sting-2026-brooklyn-k7v17_a0ag7nwya | sting | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sting-2026-brooklyn-k7v17_a0ag7lcyc | sting | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sting-2026-brooklyn-k7v17_a0ag7twrb | sting | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sting-2026-brooklyn-k7v17_a0ag7tury | sting | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sting-2026-brooklyn-k7v17_a0ag7iure | sting | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sting-2026-brooklyn-k7v1ako_v_zaccg27 | sting | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sting-2026-brooklyn-k7v1ako_v_za5cgcc | sting | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sting-2026-orlando-1aefz_fgklnyeh_ | sting | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-sting-2026-hollywood-vvg1vz_8wi3ad6 | sting | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-three-days-grace-2026-indianapolis-vv11v8vn_af0q_vg | three-days-grace | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-three-days-grace-2026-saint-louis-vv1akzku0gkd5ahjs | three-days-grace | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-three-days-grace-2026-denver-g5vzzbuiyxc-- | three-days-grace | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-three-days-grace-2026-nampa-z7r9jz1a7qz3z | three-days-grace | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-three-days-grace-2026-spokane-z7r9jz1a7qz3e | three-days-grace | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-three-days-grace-2026-san-diego-vvg1izbuciwp5c | three-days-grace | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-three-days-grace-2026-phoenix-1a_zku0gkemfp-f | three-days-grace | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-three-days-grace-2026-inglewood-vv1aazkupgkerzcmz | three-days-grace | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-dom-dolla-2026-las-vegas-z7r9jz1a7p3c3 | dom-dolla | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-motionless-in-white-2026-albany-k7vgf_5wspmvj | motionless-in-white | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-motionless-in-white-2026-portland-vvg17z_5r6traw | motionless-in-white | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-motionless-in-white-2026-pittsburgh-17aov0g65mh-tzb | motionless-in-white | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-yg-2026-honolulu-z7r9jz1aaz6-d | yg | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-yg-2026-honolulu-z7r9jz1aazajy | yg | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rawayana-2026-national-harbor-1avfz_kgkw9bb9h | rawayana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rawayana-2026-chicago-vv178z_kgkrasef7 | rawayana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rawayana-2026-inglewood-vv170z_kgkuw4lc4 | rawayana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rawayana-2026-houston-g5diz_ad2y7sg | rawayana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rawayana-2026-irving-vvg1yz_kyui28o | rawayana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-chicago-vvg1jz_2brfg7b | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-indianapolis-vvg1fz_2rfzpki | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-cincinnati-17aov0g62qly9ie | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-cleveland-z7r9jz1aaed_7 | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-bristol-g5viz_25fd7l0 | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-jersey-city-vvg1fz_2hzjb2j | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-bensalem-z7r9jz1aaz98b | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-baltimore-17a8v0g62qqx1z6 | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-louisville-17aov0g629rlldo | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-memphis-g5viz_2h5lx5n | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-jodeci-2026-thackerville-z7r9jz1aaz3ae | jodeci | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mercyme-2026-colorado-springs-z7r9jz1a70nz_ | mercyme | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mercyme-2026-park-city-vvg1bz_135gz80 | mercyme | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mercyme-2026-springfield-z7r9jz1a70n7d | mercyme | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mercyme-2026-oklahoma-city-vvg1yz_13ofzsb | mercyme | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mercyme-2026-kansas-city-z7r9jz1a70nek | mercyme | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mercyme-2026-minneapolis-z7r9jz1a70nz6 | mercyme | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-omer-adam-2026-brooklyn-1ayzk4vgkdfutko | omer-adam | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gary-allan-2026-catoosa-z7r9jz1aaza0p | gary-allan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gary-allan-2026-dodge-city-vvg1bz_gx9hm-8 | gary-allan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gary-allan-2026-lake-charles-z7r9jz1aazdcb | gary-allan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gary-allan-2026-biloxi-g5viz_889usjk | gary-allan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mon-laferte-2026-salt-lake-city-z7r9jz1a70v_v | mon-laferte | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mon-laferte-2026-las-vegas-z7r9jz1a7-sud | mon-laferte | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mon-laferte-2026-inglewood-vv170z_kgksmomdw | mon-laferte | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-mon-laferte-2026-inglewood-vvg10z_gloruht | mon-laferte | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-austin-g5diz_uux5j8i | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-irving-vvg1yz_g0p_mts | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-houston-g5diz_geaxmd2 | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-orlando-17fov0g6g3w_f1c | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-fort-lauderdale-z7r9jz1a7ppo0 | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-atlanta-z7r9jz1a7pnza | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-nashville-z7r9jz1a7p0bp | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-norfolk-z7r9jz1a7ptxe | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-richmond-z7r9jz1a7ptxv | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-pittsburgh-z7r9jz1a7pnqd | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-lenny-pearce-2026-new-york-k7vgf_gmumtdg | lenny-pearce | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-los-tucanes-de-tijuana-2026-highland-z7r9jz1a7paao | los-tucanes-de-tijuana | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-niall-horan-2026-dublin-z7r9jz1a7-mpd | niall-horan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-niall-horan-2026-dublin-z7r9jz1a7-m4y | niall-horan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-gary-allan-2026-newkirk-z7r9jz1aavecf | gary-allan | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-rufus-du-sol-2026-las-vegas-z7r9jz1aav9uy | rufus-du-sol | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-two-friends-2026-atlantic-city-1atzk4fgkd6j8cf | two-friends | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-intocable-2026-sugar-land-z7r9jz1a7x9gp | intocable | event is in the past — SeatGeek delists finished shows; nothing to maintain |
| tm-intocable-2026-san-antonio-g5diz_6xnmhis | intocable | event is in the past — SeatGeek delists finished shows; nothing to maintain |
