// Single source of truth for the dynamic route-usefulness policy.
//
// Every dynamic route type on this site (artist, city, venue, artist-city) is
// generated from the same reviewed `events.json` records, so without one shared
// rule the router, the sitemap, llms.txt, the internal-link audit, the roster
// forecast and the indexable-surface monitor would each drift into their own
// idea of which URLs deserve to be indexed. This module holds the thresholds,
// the shared publishability test, and the machine-readable exclusion reasons so
// all of them read the same decision.
//
// The policy itself — what each threshold is for, and why a route that misses
// it is kept accessible rather than redirected — is documented in
// docs/ROUTE_INDEXABILITY_POLICY.md. Change both together.
//
// Design rules this module exists to enforce:
//
//   1. Indexability is *derived*, never a maintained list. A route qualifies or
//      stops qualifying purely because its underlying event data changed, so
//      expiry self-heals in both directions.
//   2. A route that fails a gate is still a real page for a real visitor. The
//      gate controls robots meta and sitemap membership only; it never removes
//      content a visitor arrived for.
//   3. Every gate is about usefulness that can be checked against data —
//      distinct upcoming inventory and a reachable ticket destination. There is
//      deliberately no word-count threshold: padding a page to clear one would
//      be filler, which the content rules forbid.
//
// This module imports nothing, so it can be imported from any of the shared
// derivations without a cycle.

// ---------------------------------------------------------------------------
// Thresholds
// ---------------------------------------------------------------------------

// A city page answers "who is playing <city>". It needs enough breadth to be
// more than a restatement of one artist page or one venue page.
export const CITY_MIN_SHOWS = 4;
export const CITY_MIN_ARTISTS = 2;
// A city whose every upcoming show is at one venue lists exactly the shows its
// venue page lists: the same answer at two URLs. The venue page is the precise
// one, so the city page needs a second venue to be indexable.
export const CITY_MIN_VENUES = 2;
// A city page earns its place in search through price data a schedule cannot
// give: dates where two listed-price lanes can be compared. One or two such
// dates among a long schedule is a templated calendar with a price on it, so
// the city needs a run of comparable dates (owner-approved 2026-10-06, after
// Search Console showed city pages at average position 41 with one click in
// three months).
export const CITY_MIN_COMPARABLE_SHOWS = 5;
// Owner-reviewed search holdout (owner decision 2026-12-06, after the 29 Nov
// Google drop). These city pages had no Search Console impressions from
// September to December in any held export and no seller clicks since 1 Sep,
// so they are kept `noindex,follow` and out of the sitemap whatever their
// data gates say. They stay reachable for visitors. This is the one
// maintained list in this module: it is frozen, and changing it (adding a
// city or releasing one) needs the owner's OK in a reviewed PR.
// 2 Jan 2027 addition (owner decision 2026-12-21, conditional on the 2 Jan read): pages
// from the 21 Dec weak-page review that still met the pre-set test on 2 Jan 2027
// (under 5 Search Console impressions in 3 months and under 2 in 28 days, no Google
// click, no human seller click since 1 Sep, no matched sale, no new dates). Evidence:
// project files seo/weak-pages-2027-01-02/.
export const CITY_SEARCH_HOLDOUT_SLUGS = Object.freeze(new Set([
  "albuquerque-united-states",
  "arlington-united-states",
  "boise-united-states",
  "charlottesville-united-states",
  "des-moines-united-states",
  "eugene-united-states",
  "grand-rapids-united-states",
  "greensboro-united-states",
  "halifax-canada",
  "hamburg-germany",
  "hartford-united-states",
  "hershey-united-states",
  "huntington-united-states",
  "huntsville-united-states",
  "lincoln-united-states",
  "madison-united-states",
  "melbourne-australia",
  "minneapolis-united-states",
  "mobile-united-states",
  "munich-germany",
  "newcastle-upon-tyne-united-kingdom",
  "pittsburgh-united-states",
  "praha-9-czech-republic",
  "quebec-canada",
  "reading-united-states",
  "rockford-united-states",
  "saint-paul-united-states",
  "saskatoon-canada",
  "scarborough-united-kingdom",
  "sevilla-spain",
  "tampa-united-states",
  "tucson-united-states",
  "winnipeg-canada",
  "z-rich-switzerland"
]));

// A venue page answers "what is on at <venue>". Venues turn over faster than
// cities and a venue query is narrower, so the bar is a little lower.
export const VENUE_MIN_SHOWS = 3;
export const VENUE_MIN_ARTISTS = 2;
// Same reasoning as CITY_MIN_COMPARABLE_SHOWS, one date lower (owner-approved
// 2026-10-06: 28 of 184 indexed venue pages earned any impression and venue
// pages had 4 search visits in 30 days).
export const VENUE_MIN_COMPARABLE_SHOWS = 4;
// Owner-reviewed venue search holdout (owner decision 2026-12-09, Google
// recovery plan). Same rule as CITY_SEARCH_HOLDOUT_SLUGS: no Search Console
// impressions Sep-Dec in any held export and no seller clicks since 1 Sep
// (re-checked 9 Dec; two venues with fresh clicks were left out). Kept
// `noindex,follow` and out of the sitemap whatever their data gates say;
// pages stay reachable. Frozen: changes need the owner's OK in a reviewed PR.
// 2 Jan 2027 addition (owner decision 2026-12-21, conditional on the 2 Jan read): pages
// from the 21 Dec weak-page review that still met the pre-set test on 2 Jan 2027
// (under 5 Search Console impressions in 3 months and under 2 in 28 days, no Google
// click, no human seller click since 1 Sep, no matched sale, no new dates). Evidence:
// project files seo/weak-pages-2027-01-02/.
export const VENUE_SEARCH_HOLDOUT_SLUGS = Object.freeze(new Set([
  "allianz-arena-munich",
  "amerant-bank-arena-sunrise",
  "ao-arena-manchester",
  "ariat-arena-fort-worth",
  "at-t-stadium-arlington",
  "atlas-arena-d",
  "barclays-arena-hamburg",
  "bp-pulse-live-birmingham",
  "burton-cummings-theatre-winnipeg",
  "canada-life-centre-winnipeg",
  "capital-one-arena-washington",
  "cardiff-castle-cardiff",
  "choctaw-grand-theater-durant",
  "citizens-house-of-blues-boston-boston",
  "coca-cola-roxy-atlanta",
  "delta-center-salt-lake-city",
  "desert-diamond-arena-glendale",
  "eaglebank-arena-fairfax",
  "encore-theater-at-wynn-las-vegas-las-vegas",
  "ernst-happel-stadion-vienna",
  "estadi-ol-mpic-lluis-companys-barcelona",
  "estadio-gnp-seguros-ciudad-de-m-xico",
  "eventim-apollo-london",
  "fiserv-forum-milwaukee",
  "florida-theatre-jacksonville-jacksonville",
  "frost-bank-center-san-antonio",
  "gainbridge-fieldhouse-indianapolis",
  "gas-south-arena-duluth",
  "giant-center-hershey",
  "golden-1-center-sacramento",
  "grand-casino-arena-saint-paul",
  "greek-theatre-u-c-berkeley-berkeley",
  "hard-rock-live-at-etess-arena-atlantic-city",
  "hard-rock-live-orlando-orlando",
  "hard-rock-live-rockford-rockford",
  "highmark-stadium-orchard-park",
  "hollywood-palladium-hollywood",
  "house-of-blues-las-vegas-las-vegas",
  "house-of-blues-orlando-orlando",
  "hoyt-sherman-place-des-moines",
  "hyde-park-london",
  "john-paul-jones-arena-charlottesville",
  "kemba-live-columbus",
  "kfc-yum-center-louisville",
  "kia-forum-inglewood",
  "knitting-factory-spokane-spokane",
  "landmark-credit-union-live-milwaukee",
  "maine-savings-amphitheater-bangor",
  "marvel-stadium-docklands",
  "metlife-stadium-east-rutherford",
  "moda-center-portland",
  "moody-amphitheater-austin",
  "neptune-theatre-seattle",
  "numerica-veterans-arena-spokane",
  "o2-arena-praha-9",
  "orion-amphitheater-huntsville",
  "ormeau-park-belfast",
  "orpheum-theatre-vancouver",
  "oslo-spektrum-oslo",
  "ovo-arena-wembley-london",
  "ovo-hydro-glasgow",
  "palacio-de-los-deportes-ciudad-de-m-xico",
  "palau-sant-jordi-barcelona",
  "paycom-center-oklahoma-city",
  "payne-arena-hidalgo",
  "peoplesbank-arena-hartford",
  "ppg-paints-arena-pittsburgh",
  "raymond-james-stadium-tampa",
  "regions-arena-mobile",
  "rialto-theatre-tucson-tucson",
  "rockwell-at-the-complex-ut-salt-lake-city",
  "rogers-place-edmonton",
  "roig-arena-valencia",
  "rosemont-theatre-rosemont",
  "rupp-arena-lexington",
  "ryman-auditorium-nashville",
  "sap-center-at-san-jose-san-jose",
  "satellite-music-hall-memphis",
  "save-mart-center-fresno",
  "schottenstein-center-columbus",
  "scotiabank-centre-halifax",
  "scottish-gas-murrayfield-edinburgh",
  "showbox-sodo-seattle",
  "simmons-bank-arena-north-little-rock",
  "smoothie-king-center-new-orleans",
  "sofi-stadium-inglewood",
  "sphere-las-vegas",
  "stage-ae-pittsburgh",
  "t-mobile-arena-las-vegas",
  "target-center-minneapolis",
  "tennessee-theatre-knoxville",
  "th-tre-capitole-quebec",
  "the-bomb-factory-dallas",
  "the-charleston-music-hall-charleston",
  "the-chicago-theatre-chicago",
  "the-cosmopolitan-of-las-vegas-las-vegas",
  "the-depot-salt-lake-city",
  "the-fillmore-charlotte-charlotte",
  "the-fillmore-miami-beach-at-jackie-gleason-theater-miami-beach",
  "the-fillmore-san-francisco",
  "the-paramount-in-concert-with-northwell-huntington",
  "the-piece-hall-halifax",
  "the-plaza-theatre-performing-arts-center-el-paso",
  "the-sound-del-mar",
  "the-theater-at-mgm-national-harbor-national-harbor",
  "the-underground-charlotte",
  "the-union-salt-lake-city",
  "tottenham-hotspur-stadium-london",
  "township-auditorium-columbia",
  "toyota-center-tx-houston",
  "utilita-arena-cardiff-cardiff",
  "van-andel-arena-grand-rapids",
  "vystar-veterans-memorial-arena-jacksonville",
  "yaamava-theater-highland"
]));

// Owner-approved price-guide search holdout (owner decision 2026-12-19, Google
// quality checklist item 4: thin guides stay out of search until two or more
// sellers price them). These guides had 0 or 1 Search Console impressions in the
// 3 months to 12 Dec, no seller clicks from 1 Sep to 19 Dec, and two-seller prices
// on fewer than 3 dates. They stay `noindex,follow` and out of the sitemap whatever
// their data gates say, and stay reachable for visitors. Frozen: changes need the
// owner's OK in a reviewed PR. Evidence: project files seo/quality-check-2026-12-19/.
export const PRICE_GUIDE_SEARCH_HOLDOUT_SLUGS = Object.freeze(new Set([
  "10cc",
  "black-stone-cherry",
  "bryan-adams",
  "jesse-joy",
]));

// Owner-approved artist-city search holdout (owner decision 2026-12-19, after his
// Google quality checklist). Keys are "<artist-slug>/<city-slug>". These pages had
// 0 or 1 Search Console impressions in the 3 months to 12 Dec, and no seller clicks
// from 1 Sep to 19 Dec. They stay `noindex,follow` and out of the sitemap whatever their
// data gates say, and stay reachable for visitors. Frozen: changes need the owner's OK
// in a reviewed PR. List and evidence: project files seo/quality-check-2026-12-19/.
// 2 Jan 2027 addition (owner decision 2026-12-21, conditional on the 2 Jan read): pages
// from the 21 Dec weak-page review that still met the pre-set test on 2 Jan 2027
// (under 5 Search Console impressions in 3 months and under 2 in 28 days, no Google
// click, no human seller click since 1 Sep, no matched sale, no new dates). Evidence:
// project files seo/weak-pages-2027-01-02/.
export const ARTIST_CITY_SEARCH_HOLDOUT_KEYS = Object.freeze(new Set([
  "a-boogie-wit-da-hoodie/london-united-kingdom",
  "a-boogie-wit-da-hoodie/manchester-united-kingdom",
  "a-perfect-circle/niagara-falls-canada",
  "air-supply/las-vegas-united-states",
  "alan-walker/montreal-canada",
  "backstreet-boys/ciudad-de-m-xico-mexico",
  "backstreet-boys/hamburg-germany",
  "backstreet-boys/z-rich-switzerland",
  "barry-manilow/estero-united-states",
  "billy-strings/asheville-united-states",
  "billy-strings/birmingham-united-states",
  "billy-strings/duluth-united-states",
  "billy-strings/greensboro-united-states",
  "billy-strings/nashville-united-states",
  "billy-strings/north-charleston-united-states",
  "billy-strings/saint-augustine-united-states",
  "billy-strings/saint-louis-united-states",
  "black-stone-cherry/london-united-kingdom",
  "blue-october/houston-united-states",
  "blue-october/portland-united-states",
  "bon-jovi/munich-germany",
  "bon-jovi/toronto-canada",
  "bon-jovi/vienna-austria",
  "boyz-ii-men/las-vegas-united-states",
  "boyz-ii-men/national-harbor-united-states",
  "brandi-carlile/london-united-kingdom",
  "brandi-carlile/manchester-united-kingdom",
  "bruno-mars/auckland-new-zealand",
  "bruno-mars/barcelona-spain",
  "bruno-mars/brisbane-australia",
  "bruno-mars/dublin-ireland",
  "bruno-mars/manchester-united-kingdom",
  "bruno-mars/perth-australia",
  "bruno-mars/stockholm-sweden",
  "bruno-mars/sydney-australia",
  "bruno-mars/vienna-austria",
  "bruno-mars/z-rich-switzerland",
  "bts/melbourne-australia",
  "calvin-harris/boston-united-states",
  "calvin-harris/oakland-united-states",
  "calvin-harris/san-diego-united-states",
  "calvin-harris/seattle-united-states",
  "calvin-harris/vancouver-canada",
  "carin-leon/las-vegas-united-states",
  "carly-rae-jepsen/toronto-canada",
  "chelsea-cutler/washington-united-states",
  "cody-jinks/fort-worth-united-states",
  "cody-johnson/albany-united-states",
  "cody-johnson/austin-united-states",
  "cody-johnson/charlottesville-united-states",
  "cody-johnson/evansville-united-states",
  "dinosaur-jr/brooklyn-united-states",
  "dropkick-murphys/boston-united-states",
  "dropkick-murphys/quebec-canada",
  "dropkick-murphys/winnipeg-canada",
  "dylan-gossett/glasgow-united-kingdom",
  "earth-wind-fire/new-york-united-states",
  "earth-wind-fire/temecula-united-states",
  "ella-langley/dublin-ireland",
  "ella-langley/oklahoma-city-united-states",
  "fall-out-boy/manchester-united-kingdom",
  "feid/brooklyn-united-states",
  "feid/chicago-united-states",
  "feid/ciudad-de-m-xico-mexico",
  "feid/inglewood-united-states",
  "fontaines-d-c/m-xico-mexico",
  "fontaines-d-c/nashville-united-states",
  "fontaines-d-c/vancouver-canada",
  "foo-fighters/mountain-view-united-states",
  "foreigner/bethlehem-united-states",
  "foreigner/las-vegas-united-states",
  "garth-brooks/belfast-united-kingdom",
  "garth-brooks/birmingham-united-states",
  "garth-brooks/boise-united-states",
  "garth-brooks/omaha-united-states",
  "garth-brooks/raleigh-united-states",
  "garth-brooks/sioux-falls-united-states",
  "gavin-adcock/helotes-united-states",
  "gavin-adcock/saint-louis-united-states",
  "grace-potter/portland-united-states",
  "gracie-abrams/glasgow-united-kingdom",
  "hans-zimmer/vancouver-canada",
  "harry-styles/madrid-spain",
  "hilary-duff/anaheim-united-states",
  "hilary-duff/ciudad-de-m-xico-mexico",
  "illenium/san-francisco-united-states",
  "interpol/seattle-united-states",
  "jack-johnson/st-austell-united-kingdom",
  "jake-bugg/london-united-kingdom",
  "jhene-aiko/los-angeles-united-states",
  "jodeci/charlotte-united-states",
  "journey/stateline-united-states",
  "kings-of-leon/london-united-kingdom",
  "kpop-demon-hunters/amsterdam-netherlands",
  "kpop-demon-hunters/chicago-united-states",
  "kpop-demon-hunters/columbus-united-states",
  "kpop-demon-hunters/london-united-kingdom",
  "kpop-demon-hunters/los-angeles-united-states",
  "kpop-demon-hunters/newark-united-states",
  "kpop-demon-hunters/oakland-united-states",
  "leon-bridges/calgary-canada",
  "leon-bridges/london-united-kingdom",
  "lizzy-mcalpine/boston-united-states",
  "lizzy-mcalpine/glasgow-united-kingdom",
  "lola-young/chicago-united-states",
  "lord-huron/los-angeles-united-states",
  "lord-huron/seattle-united-states",
  "lord-huron/vancouver-canada",
  "marc-anthony/las-vegas-united-states",
  "mat-kearney/charlottesville-united-states",
  "melissa-etheridge/vashon-united-states",
  "michelle-branch/nashville-united-states",
  "michelle-branch/tulsa-united-states",
  "morgan-wallen/athens-united-states",
  "muse/madrid-spain",
  "muse/valencia-spain",
  "needtobreathe/memphis-united-states",
  "niall-horan/ciudad-de-m-xico-mexico",
  "nickelback/london-united-kingdom",
  "noah-kahan/detroit-united-states",
  "noah-kahan/east-rutherford-united-states",
  "noah-kahan/london-united-kingdom",
  "nothing-but-thieves/amsterdam-netherlands",
  "oasis/amsterdam-netherlands",
  "oasis/barcelona-spain",
  "phoebe-bridgers/edmonton-canada",
  "phoebe-bridgers/newark-united-states",
  "pink-martini/colorado-springs-united-states",
  "pink-martini/minneapolis-united-states",
  "raye/london-united-kingdom",
  "remi-wolf/boston-united-states",
  "remi-wolf/chicago-united-states",
  "remi-wolf/morrison-united-states",
  "remi-wolf/phoenix-united-states",
  "remi-wolf/toronto-canada",
  "riley-green/gilford-united-states",
  "riley-green/orange-beach-united-states",
  "riley-green/toronto-canada",
  "rod-stewart/dublin-ireland",
  "rod-stewart/glasgow-united-kingdom",
  "rod-stewart/hollywood-united-states",
  "rod-stewart/london-united-kingdom",
  "rod-stewart/manchester-united-kingdom",
  "rod-stewart/morrison-united-states",
  "rush/glasgow-united-kingdom",
  "rush/london-united-kingdom",
  "rush/manchester-united-kingdom",
  "saint-levant/silver-spring-united-states",
  "saint-levant/toronto-canada",
  "sam-fender/cardiff-united-kingdom",
  "sam-fender/edinburgh-united-kingdom",
  "sam-fender/newcastle-upon-tyne-united-kingdom",
  "santana/san-francisco-united-states",
  "sienna-spiro/dublin-ireland",
  "sienna-spiro/manchester-united-kingdom",
  "simply-red/amsterdam-netherlands",
  "simply-red/halifax-united-kingdom",
  "sombr/m-xico-mexico",
  "stella-lefty/brooklyn-united-states",
  "stella-lefty/london-united-kingdom",
  "stella-lefty/nashville-united-states",
  "sting/las-vegas-united-states",
  "stray-kids/arnhem-netherlands",
  "sylvan-esso/denver-united-states",
  "sylvan-esso/portland-united-states",
  "tame-impala/ciudad-de-m-xico-mexico",
  "tame-impala/london-united-kingdom",
  "tame-impala/rotterdam-netherlands",
  "tame-impala/tulsa-united-states",
  "teddy-swims/dublin-ireland",
  "teddy-swims/fornebu-norway",
  "teddy-swims/glasgow-united-kingdom",
  "teddy-swims/merksem-antwerpen-belgium",
  "the-airborne-toxic-event/menlo-park-united-states",
  "the-avett-brothers/orlando-united-states",
  "the-dead-south/montreal-canada",
  "the-doobie-brothers/las-vegas-united-states",
  "the-red-clay-strays/bend-united-states",
  "tommy-emmanuel/saint-louis-united-states",
  "treaty-oak-revival/glasgow-united-kingdom",
  "treaty-oak-revival/london-united-kingdom",
  "treaty-oak-revival/manchester-united-kingdom",
  "turnpike-troubadours/morrison-united-states",
  "two-door-cinema-club/hollywood-united-states",
  "two-friends/ottawa-canada",
  "ty-myers/toronto-canada",
  "ty-myers/winnipeg-canada",
  "u2/ciudad-de-m-xico-mexico",
  "u2/foxborough-united-states",
  "u2/inglewood-united-states",
  "u2/miami-united-states",
  "u2/sevilla-spain",
  "yacht-rock-revue/asbury-park-united-states",
  "yacht-rock-revue/atlanta-united-states",
  "yacht-rock-revue/boston-united-states",
  "yacht-rock-revue/chicago-united-states",
  "yacht-rock-revue/hampton-beach-united-states",
  "yacht-rock-revue/new-york-united-states",
  "yuridia/inglewood-united-states",
  "yuridia/rosemont-united-states",
  "zach-bryan/chicago-united-states",
  "zach-bryan/edmonton-canada",
  "zach-bryan/vancouver-canada"
]));

// An artist-city page answers "<artist> tickets in <city>". With a single date
// it is the artist page filtered to one show card and holds no fact the artist
// page does not already carry, so it is only indexable for a genuine multi-date
// city run. Single-date combinations stay reachable and `noindex,follow` —
// see docs/ROUTE_INDEXABILITY_POLICY.md § Artist-city.
export const ARTIST_CITY_MIN_SHOWS = 2;

// Artist-city pages that were in the artist-city sitemap on 2026-12-21, when
// Ollie approved the stricter rule for new pages (project thread, 21 Dec 2026:
// "new artist-city pages stay hidden from Google until they have 3 dates or
// some demand"). These keep the original two-show threshold
// (ARTIST_CITY_MIN_SHOWS); any other artist-city combination needs
// ARTIST_CITY_NEW_PAGE_MIN_SHOWS publishable upcoming shows before it is
// indexable. Frozen: never regenerate. A page that later earns demand is
// added here only in a reviewed PR. See docs/ROUTE_INDEXABILITY_POLICY.md
// § Artist-city.
// Canonical twins (owner decision 2026-12-21, confirmed by the 2 Jan 2027 read).
// Each page on the left lists 80% or more of the same dated shows as the page on
// the right, so it names that page as its canonical (Google's advice for
// duplicates within one site is a canonical or a redirect, not noindex). The twin
// stays reachable and index,follow for visitors but leaves the sitemap and
// llms.txt. Frozen: changes need the owner's OK in a reviewed PR. If a target
// stops being indexable, remove its entry in the same PR. Evidence: project files
// seo/weak-pages-2027-01-02/.
export const CANONICAL_TWIN_PATHS = Object.freeze(new Map([
  ["/cities/asheville-united-states", "/venues/harrah-s-cherokee-center-asheville-asheville"],
  ["/cities/merksem-antwerpen-belgium", "/venues/afas-dome-merksem-antwerpen"],
  ["/cities/stockholm-sweden", "/venues/strawberry-arena-stockholm"],
  ["/venues/westgate-las-vegas-international-theater-las-vegas", "/artists/barry-manilow/tickets/las-vegas-united-states"]
]));

export function canonicalTwinTarget(path) {
  return CANONICAL_TWIN_PATHS.get(String(path || "")) || "";
}

// 2 Jan 2027: the 48 keys moved to ARTIST_CITY_SEARCH_HOLDOUT_KEYS were taken out of
// this set, so the two lists never overlap.
export const ARTIST_CITY_ESTABLISHED_KEYS = Object.freeze(new Set([
  "a-perfect-circle/las-vegas-united-states",
  "alan-walker/new-york-united-states",
  "alan-walker/toronto-canada",
  "alex-warren/las-vegas-united-states",
  "andrea-bocelli/hollywood-united-states",
  "backstreet-boys/amsterdam-netherlands",
  "backstreet-boys/las-vegas-united-states",
  "backstreet-boys/london-united-kingdom",
  "backstreet-boys/munich-germany",
  "backstreet-boys/toronto-canada",
  "backstreet-boys/vienna-austria",
  "barry-manilow/las-vegas-united-states",
  "blue-october/phoenix-united-states",
  "blue-october/sacramento-united-states",
  "brandi-carlile/glasgow-united-kingdom",
  "brandi-carlile/seattle-united-states",
  "bruno-mars/melbourne-australia",
  "bruno-mars/munich-germany",
  "bts/sydney-australia",
  "calvin-harris/brooklyn-united-states",
  "calvin-harris/chicago-united-states",
  "calvin-harris/inglewood-united-states",
  "charli-xcx/london-united-kingdom",
  "death-cab-for-cutie/atlanta-united-states",
  "death-cab-for-cutie/boston-united-states",
  "ella-langley/birmingham-united-states",
  "ella-langley/dallas-united-states",
  "ella-langley/inglewood-united-states",
  "ella-langley/nashville-united-states",
  "ella-langley/new-york-united-states",
  "fkj/vancouver-canada",
  "fontaines-d-c/boston-united-states",
  "fontaines-d-c/forest-hills-united-states",
  "fontaines-d-c/manchester-united-kingdom",
  "foo-fighters/london-united-kingdom",
  "garth-brooks/lexington-united-states",
  "garth-brooks/north-little-rock-united-states",
  "gracie-abrams/amsterdam-netherlands",
  "gracie-abrams/atlanta-united-states",
  "gracie-abrams/barcelona-spain",
  "gracie-abrams/berlin-germany",
  "gracie-abrams/boston-united-states",
  "gracie-abrams/brooklyn-united-states",
  "gracie-abrams/charlotte-united-states",
  "gracie-abrams/chicago-united-states",
  "gracie-abrams/dublin-ireland",
  "gracie-abrams/london-united-kingdom",
  "gracie-abrams/manchester-united-kingdom",
  "gracie-abrams/merksem-antwerpen-belgium",
  "gracie-abrams/montreal-canada",
  "gracie-abrams/nashville-united-states",
  "gracie-abrams/philadelphia-united-states",
  "gracie-abrams/portland-united-states",
  "gracie-abrams/seattle-united-states",
  "gracie-abrams/toronto-canada",
  "gracie-abrams/washington-united-states",
  "harry-styles/arlington-united-states",
  "harry-styles/atlanta-united-states",
  "harry-styles/chicago-united-states",
  "harry-styles/glendale-united-states",
  "harry-styles/london-united-kingdom",
  "harry-styles/pasadena-united-states",
  "harry-styles/toronto-canada",
  "hilary-duff/vancouver-canada",
  "jack-johnson/las-vegas-united-states",
  "josiah-queen/fort-worth-united-states",
  "karol-g/barcelona-spain",
  "karol-g/madrid-spain",
  "karol-g/sevilla-spain",
  "kenny-chesney/foxborough-united-states",
  "kpop-demon-hunters/belmont-park-united-states",
  "kpop-demon-hunters/dallas-united-states",
  "lionel-richie/las-vegas-united-states",
  "lizzy-mcalpine/london-united-kingdom",
  "lizzy-mcalpine/minneapolis-united-states",
  "lola-young/toronto-canada",
  "malcolm-todd/london-united-kingdom",
  "metallica/las-vegas-united-states",
  "michelle-branch/toronto-canada",
  "morgan-wallen/arlington-united-states",
  "morgan-wallen/columbus-united-states",
  "morgan-wallen/foxborough-united-states",
  "morgan-wallen/nashville-united-states",
  "morgan-wallen/orchard-park-united-states",
  "morgan-wallen/tampa-united-states",
  "noah-kahan/boston-united-states",
  "oasis/foxborough-united-states",
  "oasis/glasgow-united-kingdom",
  "oasis/las-vegas-united-states",
  "oasis/manchester-united-kingdom",
  "oasis/munich-germany",
  "oasis/stevenage-united-kingdom",
  "olivia-rodrigo/amsterdam-netherlands",
  "olivia-rodrigo/barcelona-spain",
  "olivia-rodrigo/brooklyn-united-states",
  "olivia-rodrigo/inglewood-united-states",
  "olivia-rodrigo/london-united-kingdom",
  "olivia-rodrigo/munich-germany",
  "remi-wolf/washington-united-states",
  "riley-green/clarkston-united-states",
  "rush/las-vegas-united-states",
  "saint-levant/brooklyn-united-states",
  "saint-levant/detroit-united-states",
  "saint-levant/los-angeles-united-states",
  "saint-levant/vancouver-canada",
  "sam-fender/london-united-kingdom",
  "sam-fender/manchester-united-kingdom",
  "santana/las-vegas-united-states",
  "sienna-spiro/chicago-united-states",
  "sienna-spiro/edinburgh-united-kingdom",
  "sienna-spiro/new-york-united-states",
  "simple-minds/amsterdam-netherlands",
  "sombr/amsterdam-netherlands",
  "sombr/london-united-kingdom",
  "stella-lefty/toronto-canada",
  "stray-kids/chicago-united-states",
  "stray-kids/munich-germany",
  "tame-impala/manchester-united-kingdom",
  "teddy-swims/amsterdam-netherlands",
  "teddy-swims/london-united-kingdom",
  "teddy-swims/manchester-united-kingdom",
  "the-red-clay-strays/huntsville-united-states",
  "the-red-clay-strays/mobile-united-states",
  "tobymac/fairfax-united-states",
  "travis-tritt/nashville-united-states",
  "u2/amsterdam-netherlands",
  "u2/barcelona-spain",
  "u2/chicago-united-states",
  "u2/east-rutherford-united-states",
  "u2/london-united-kingdom",
  "u2/stockholm-sweden",
  "u2/toronto-canada",
  "yacht-rock-revue/huntington-united-states",
  "yacht-rock-revue/nashville-united-states",
  "zach-bryan/east-rutherford-united-states"
]));

// Artist-city pages that are not in ARTIST_CITY_ESTABLISHED_KEYS need this many
// publishable upcoming shows (owner decision 2026-12-21): most two-date pages
// created after 5 Dec drew no impressions and no seller clicks.
export const ARTIST_CITY_NEW_PAGE_MIN_SHOWS = 3;
// When every upcoming show the artist has is in this one city, the artist-city
// page lists exactly the dates the artist page lists, and the artist page is
// the stronger canonical for the same query. It needs the artist to be playing
// a second city to say anything the artist page does not.
export const ARTIST_CITY_MIN_ARTIST_CITIES = 2;

// The on-sale calendar (/on-sale) answers "what goes on sale soon". It lists
// Ticketmaster public on-sale times already carried on reviewed events, so it
// is only worth indexing while it lists more than one artist's run.
export const ONSALE_CALENDAR_MIN_SHOWS = 3;
export const ONSALE_CALENDAR_MIN_ARTISTS = 2;

// An artist price guide (/artists/<artist>/ticket-prices) answers "how much are
// <artist> tickets". It only says something the artist page does not when it
// covers a genuine run of dates in more than one city, and when enough of those
// dates can carry a listed-price snapshot at all (verified provenance on a
// snapshot lane). Below that it is the artist page with fewer buttons, so it
// renders noindex,follow — see docs/ROUTE_INDEXABILITY_POLICY.md § Price guide.
export const PRICE_GUIDE_MIN_SHOWS = 6;
export const PRICE_GUIDE_MIN_CITIES = 2;
// A residency is one city with many nights, and "<artist> Sphere ticket
// prices" is a real question the date-by-date guide answers. Owner decision
// 2026-10-23: one city is enough from this many dates. Every other gate
// condition (snapshot-ready dates, 2+ priced sites on a date) still applies.
export const PRICE_GUIDE_RESIDENCY_MIN_SHOWS = 10;
export const PRICE_GUIDE_MIN_SNAPSHOT_READY_SHOWS = 3;

// An artist presale page (/artists/<artist>/presale) answers "<artist>
// presale" and "when do <artist> tickets go on sale". It only says something
// the artist page and /on-sale do not while Ticketmaster lists at least one
// named presale window for an upcoming date that is open now or opens within
// PRESALE_PAGE_INDEX_DAYS. Outside that it renders noindex,follow until the
// next tour's presales are listed — see docs/ROUTE_INDEXABILITY_POLICY.md
// § Presale page.
//
// An open window counts only if it opened within PRESALE_PAGE_FRESH_DAYS.
// Ticketmaster also lists standing channels as presales ("VIP Packages
// Onsale", card-member allocations) that open with the tour and close at the
// show, months later. Counting those indexed nearly every touring artist's
// presale page with "a presale is open now" for a sale that began long ago.
export const PRESALE_PAGE_INDEX_DAYS = 30;
export const PRESALE_PAGE_FRESH_DAYS = 14;
export const PRESALE_PAGE_MIN_WINDOWS = 1;

// Comparison data. Every aggregation route (city, venue, artist-city, price
// guide) promises a comparison of ticket options, and a listed-price
// comparison is only ever same-event (docs/PROVIDER_DATA_POLICY.md). So such a
// route is indexable only while at least one of its publishable upcoming dates
// has verified, URL-bearing provenance on COMPARISON_MIN_PRICE_PROVIDERS of the
// listed-price lanes. Date count does not substitute for it: a run of dates
// with one price lane, or none, is a templated schedule, not a comparison.
// Adopted 2026-10-05 during Google's September 2026 spam update — see
// docs/ROUTE_INDEXABILITY_POLICY.md § Comparison data.
//
// The lanes that can carry a numeric listed-price snapshot at all: the ones
// with owner-confirmed price display rights. Re-exported as
// PRICE_GUIDE_SNAPSHOT_PROVIDERS by functions/_price-guides.js, and held equal
// to SCHEMA_OFFERS_APPROVED_PROVIDERS in functions/[[path]].js by
// scripts/price-guides.test.mjs. SeatGeek may display on existing pages but
// stays out of static SEO route eligibility until its feed supplies numeric
// rows reliably; Ticketmaster remains a link source.
export const PRICE_SNAPSHOT_PROVIDERS = Object.freeze(["vivid-seats", "ticketnetwork", "stubhub-international"]);
export const COMPARISON_MIN_PRICE_PROVIDERS = 2;

// ---------------------------------------------------------------------------
// Event lifecycle (Ticketmaster status)
// ---------------------------------------------------------------------------

// `ticketmaster_status_code` carries the verbatim Discovery API
// `dates.status.code` for an event whose Ticketmaster status is not a normal
// sale state. The nightly field-sync (scripts/apply-tm-updates.mjs) writes it
// from the event's own Discovery record and removes it when Ticketmaster
// reports the event on sale again. Absent means nothing is known against the
// event — the existing sale-state rules (`status`, `public_onsale_at`) apply
// unchanged. It is a separate field from `status`, which is TTC's own sale
// state and stays within its validated enum.
export const TICKETMASTER_STATUS_FIELD = "ticketmaster_status_code";

// The Discovery codes that are stored in that field — the same set the
// field-sync records. `offsale` is not one: it proves nothing about the show.
export const TICKETMASTER_LIFECYCLE_CODES = Object.freeze(["cancelled", "canceled", "postponed", "rescheduled"]);

export const EVENT_LIFECYCLE = Object.freeze({
  SCHEDULED: "scheduled",
  CANCELLED: "cancelled",
  POSTPONED: "postponed",
  RESCHEDULED: "rescheduled",
  UNRECOGNISED: "unrecognised"
});

/**
 * The event's lifecycle as stored. Ticketmaster spells cancellation both ways.
 * A stored value this module does not recognise is reported as such, and is
 * treated as a hold below: an unknown status must fail closed, not open.
 *
 * @param {any} event
 * @returns {string} One of EVENT_LIFECYCLE.
 */
export function eventLifecycle(event) {
  const code = String(event?.[TICKETMASTER_STATUS_FIELD] ?? "").trim().toLowerCase();
  if (!code || code === "onsale") return EVENT_LIFECYCLE.SCHEDULED;
  if (code === "cancelled" || code === "canceled") return EVENT_LIFECYCLE.CANCELLED;
  if (code === "postponed") return EVENT_LIFECYCLE.POSTPONED;
  if (code === "rescheduled") return EVENT_LIFECYCLE.RESCHEDULED;
  return EVENT_LIFECYCLE.UNRECOGNISED;
}

/**
 * Must every ticket destination for this event be withheld? True for a
 * cancelled or postponed show, and for any stored status this module does not
 * recognise. A rescheduled show is not held: Ticketmaster has confirmed its
 * new date, which the field-sync applies from the same record.
 *
 * Every CTA gate — the renderer's providerEventPublishable, /api/shows,
 * /api/out, public/app.js and the offline mirror in
 * scripts/lib/event-link-coverage.mjs — checks this first, so one stored value
 * governs every surface.
 *
 * @param {any} event
 * @returns {boolean}
 */
export function eventLifecycleHeld(event) {
  const lifecycle = eventLifecycle(event);
  return lifecycle !== EVENT_LIFECYCLE.SCHEDULED && lifecycle !== EVENT_LIFECYCLE.RESCHEDULED;
}

// ---------------------------------------------------------------------------
// Event publishability
// ---------------------------------------------------------------------------

// A route whose upcoming shows are all CTA-suppressed can list dates but cannot
// lead anywhere, so it cannot serve the comparison purpose its title promises.
// "Can lead anywhere" must mean exactly what the renderer means by it.
//
// This mirrors providerEventPublishable() in functions/[[path]].js (and the
// equivalent gate in functions/api/out.js and public/app.js), which publishes a
// CTA when EITHER of two independent things holds:
//
//   1. the row has a stored Ticketmaster destination — this governs the
//      Ticketmaster link; or
//   2. any non-Ticketmaster provider link carries its own verified provenance —
//      the standalone resale CTA, which publishes on a `needs_recheck` row
//      precisely because that provider verified the destination independently
//      of the Ticketmaster storefront recheck.
//
// Case 2 is not an edge case in this data: every upcoming show in Arlington,
// Houston and Sunrise is `needs_recheck` with a verified SeatGeek link, and all
// of them render a live SeatGeek CTA. Testing only the row status would call
// those pages dead ends and de-index them while their buttons still work.
/**
 * Is the event announced but not yet on public sale? Ticketmaster's verbatim
 * `sales.public.startDateTime`, carried as `public_onsale_at`, is still in the
 * future. Such a date renders as a card with no ticket CTA, so it is never a
 * publishable destination and never gets a MusicEvent node. Single source for
 * the router, the route gates and the schema validator.
 *
 * @param {any} event
 * @param {number} [now]
 * @returns {boolean}
 */
export function publicOnsalePending(event, now = Date.now()) {
  const at = Date.parse(String(event?.public_onsale_at || ""));
  return Number.isFinite(at) && at > now;
}

/**
 * Does this reviewed event currently carry at least one publishable ticket
 * destination, from any provider?
 *
 * @param {any} event Raw events.json record.
 * @param {number} [now] Evaluation instant; derivations pass their own clock.
 * @returns {boolean}
 */
export function eventPublishable(event, now = Date.now()) {
  // Before the public on-sale only a verified resale destination leads
  // anywhere — the same rule the card renderer applies since 2026-09-24
  // (providerEventPublishable in [[path]].js) — so it is checked first, and
  // only the Ticketmaster fallback below waits for the on-sale.
  // A cancelled or postponed show leads nowhere, whatever links it still has.
  if (eventLifecycleHeld(event)) return false;
  const links = event?.provider_links && typeof event.provider_links === "object" ? event.provider_links : {};
  // A standalone verified resale destination is enough on its own — but only
  // when it actually has a stored URL to send the visitor to. `verified: true`
  // with no `url` is provenance without a destination, and the renderer's
  // safe-URL check would drop the button, so counting it would claim a
  // reachable page that has no reachable link.
  for (const [provider, link] of Object.entries(links)) {
    if (provider === "ticketmaster") continue;
    if (link?.verified === true && String(link?.url || "").trim()) return true;
  }
  if (publicOnsalePending(event, now)) return false;
  return eventStatusPublishable(event, now);
}

/**
 * The listed-price lanes this event carries verified provenance and a stored
 * URL on. Static readiness, like the price-guide gate: whether a price is
 * cached right now is never consulted, so indexability cannot flap with D1.
 *
 * @param {any} event Raw events.json record.
 * @returns {string[]}
 */
export function eventPriceSnapshotProviders(event) {
  const links = event?.provider_links && typeof event.provider_links === "object" ? event.provider_links : {};
  return PRICE_SNAPSHOT_PROVIDERS.filter((provider) => links[provider]?.verified === true && Boolean(String(links[provider]?.url || "").trim()));
}

/**
 * Can this event's page show a same-event price comparison? It must lead
 * somewhere at all (eventPublishable) and carry COMPARISON_MIN_PRICE_PROVIDERS
 * snapshot-ready lanes.
 *
 * @param {any} event Raw events.json record.
 * @param {number} [now]
 * @returns {boolean}
 */
export function eventPriceComparable(event, now = Date.now()) {
  return eventPublishable(event, now) && eventPriceSnapshotProviders(event).length >= COMPARISON_MIN_PRICE_PROVIDERS;
}

/**
 * Does this event carry at least one listed-price lane? The artist-city gate's
 * price-data requirement (owner-approved 2026-10-17): a multi-date run needs
 * real listed-price data on one of its dates, not a two-lane comparison.
 *
 * @param {any} event Raw events.json record.
 * @param {number} [now]
 * @returns {boolean}
 */
export function eventPriceListed(event, now = Date.now()) {
  return eventPublishable(event, now) && eventPriceSnapshotProviders(event).length >= 1;
}

/**
 * Does this event have a Ticketmaster destination suitable for the route's
 * event-level representation? verification_status remains useful provenance,
 * but no longer creates a manual review gate. The outbound redirect performs
 * the strict host and event-id validation before sending a visitor away.
 *
 * Callers must be explicit about which of the two they mean:
 *
 *   eventPublishable()       -> "can this page lead anywhere?"  (indexability)
 *   eventStatusPublishable() -> "does this event get a MusicEvent node?" (schema)
 *
 * @param {any} event Raw events.json record.
 * @returns {boolean}
 */
export function eventStatusPublishable(event, now = Date.now()) {
  if (eventLifecycleHeld(event)) return false;
  if (publicOnsalePending(event, now)) return false;
  return eventTicketmasterSourced(event);
}

/**
 * Is the event record backed by its Ticketmaster source — a stored
 * Ticketmaster destination or a verified Ticketmaster link? The source half of
 * eventStatusPublishable, without its sale-state conditions, so the event
 * page's structured data can describe a cancelled or postponed date from the
 * same official record (functions/_event-pages.js → eventPageSchemaDecision).
 *
 * @param {any} event Raw events.json record.
 * @returns {boolean}
 */
export function eventTicketmasterSourced(event) {
  const destination = String(event?.ticketmaster_url || event?.source_url || "").trim();
  if (destination) return true;
  return event?.provider_links?.ticketmaster?.verified === true;
}

// ---------------------------------------------------------------------------
// Gate decisions
// ---------------------------------------------------------------------------

// Stable machine-readable exclusion reasons. `npm run audit:indexable-surface`
// groups non-indexable routes by these, so renaming one changes a reported
// figure — add a new code rather than repurposing an existing one.
export const EXCLUSION_REASONS = Object.freeze({
  NO_UPCOMING_SHOWS: "no_upcoming_shows",
  BELOW_SHOW_THRESHOLD: "below_show_threshold",
  BELOW_ARTIST_THRESHOLD: "below_artist_threshold",
  NO_PUBLISHABLE_DESTINATION: "no_publishable_destination",
  ARTIST_NOT_EDITORIALLY_INDEXABLE: "artist_not_editorially_indexable",
  BELOW_CITY_THRESHOLD: "below_city_threshold",
  BELOW_PRICE_COVERAGE_THRESHOLD: "below_price_coverage_threshold",
  NO_PRICE_COMPARISON: "no_price_comparison",
  NO_LISTED_PRICE: "no_listed_price",
  BELOW_VENUE_THRESHOLD: "below_venue_threshold",
  DUPLICATES_ARTIST_PAGE: "duplicates_artist_page",
  NO_PRESALE_WINDOW: "no_presale_window",
  OWNER_SEARCH_HOLDOUT: "owner_search_holdout"
});

/**
 * @typedef {Object} GateDecision
 * @property {boolean} indexable
 * @property {string[]} reasons Empty when indexable; otherwise every failed gate.
 */

/**
 * City-page gate.
 *
 * @param {{ slug?: string, showCount: number, artistCount: number, venueCount: number, publishableCount: number, comparableCount: number }} city
 * @returns {GateDecision}
 */
export function cityGate(city) {
  const reasons = [];
  if (CITY_SEARCH_HOLDOUT_SLUGS.has(String(city?.slug || ""))) reasons.push(EXCLUSION_REASONS.OWNER_SEARCH_HOLDOUT);
  if (!city?.showCount) reasons.push(EXCLUSION_REASONS.NO_UPCOMING_SHOWS);
  else if (city.showCount < CITY_MIN_SHOWS) reasons.push(EXCLUSION_REASONS.BELOW_SHOW_THRESHOLD);
  if ((city?.artistCount || 0) < CITY_MIN_ARTISTS) reasons.push(EXCLUSION_REASONS.BELOW_ARTIST_THRESHOLD);
  if (city?.showCount && (city?.venueCount || 0) < CITY_MIN_VENUES) reasons.push(EXCLUSION_REASONS.BELOW_VENUE_THRESHOLD);
  if (!(city?.publishableCount > 0)) reasons.push(EXCLUSION_REASONS.NO_PUBLISHABLE_DESTINATION);
  else if (!(city?.comparableCount > 0)) reasons.push(EXCLUSION_REASONS.NO_PRICE_COMPARISON);
  else if (city.comparableCount < CITY_MIN_COMPARABLE_SHOWS) reasons.push(EXCLUSION_REASONS.BELOW_PRICE_COVERAGE_THRESHOLD);
  return { indexable: reasons.length === 0, reasons };
}

/**
 * On-sale calendar gate. Counts the dates the page lists: upcoming public
 * on-sales plus those that opened in the recent window.
 *
 * @param {{ showCount: number, artistCount: number }} calendar
 * @returns {GateDecision}
 */
export function onsaleCalendarGate(calendar) {
  const reasons = [];
  if (!calendar?.showCount) reasons.push(EXCLUSION_REASONS.NO_UPCOMING_SHOWS);
  else if (calendar.showCount < ONSALE_CALENDAR_MIN_SHOWS) reasons.push(EXCLUSION_REASONS.BELOW_SHOW_THRESHOLD);
  if ((calendar?.artistCount || 0) < ONSALE_CALENDAR_MIN_ARTISTS) reasons.push(EXCLUSION_REASONS.BELOW_ARTIST_THRESHOLD);
  return { indexable: reasons.length === 0, reasons };
}

/**
 * Presale-page gate — the data-derived half. The caller applies the editorial
 * half (the artist page itself indexable).
 *
 * @param {{ showCount: number, indexWindowCount: number }} view
 * @returns {GateDecision}
 */
// Owner-approved presale search holdout (owner decision 2026-12-19, after his Google
// quality checklist). These artists' presale pages had 0 or 1 Search Console impressions
// in the 3 months to 12 Dec and no seller clicks from 1 Sep to 19 Dec. They stay
// `noindex,follow` and out of the sitemap whatever their windows say, and stay reachable.
// Frozen: releasing one (say, for a big new tour) needs the owner's OK in a reviewed PR.
export const PRESALE_SEARCH_HOLDOUT_SLUGS = Object.freeze(new Set([
  "beck",
  "breaking-benjamin",
  "chelsea-cutler",
  "ella-langley",
  "flans",
  "fonseca",
  "hans-zimmer",
  "jesse-joy",
  "lukas-graham",
  "pink-martini",
  "rush",
  "simple-plan",
  "stella-lefty",
  "the-lemonheads",
  "tori-kelly",
  "vnv-nation",
  "yacht-rock-revue",
  "yuri"
]));

export function presalePageGate(view) {
  const reasons = [];
  if (!view?.showCount) reasons.push(EXCLUSION_REASONS.NO_UPCOMING_SHOWS);
  if ((view?.indexWindowCount || 0) < PRESALE_PAGE_MIN_WINDOWS) reasons.push(EXCLUSION_REASONS.NO_PRESALE_WINDOW);
  if (PRESALE_SEARCH_HOLDOUT_SLUGS.has(String(view?.artistSlug || ""))) reasons.push(EXCLUSION_REASONS.OWNER_SEARCH_HOLDOUT);
  return { indexable: reasons.length === 0, reasons };
}

/**
 * Price-guide gate — the data-derived half. The caller applies the editorial
 * half (registered guide, artist page itself indexable).
 *
 * @param {{ showCount: number, cityCount: number, publishableCount: number, snapshotReadyCount: number, comparableCount: number }} guide
 * @returns {GateDecision}
 */
export function priceGuideGate(guide) {
  const reasons = [];
  if (PRICE_GUIDE_SEARCH_HOLDOUT_SLUGS.has(String(guide?.artistSlug || ""))) reasons.push(EXCLUSION_REASONS.OWNER_SEARCH_HOLDOUT);
  if (!guide?.showCount) reasons.push(EXCLUSION_REASONS.NO_UPCOMING_SHOWS);
  else if (guide.showCount < PRICE_GUIDE_MIN_SHOWS) reasons.push(EXCLUSION_REASONS.BELOW_SHOW_THRESHOLD);
  const residency = guide?.cityCount === 1 && (guide?.showCount || 0) >= PRICE_GUIDE_RESIDENCY_MIN_SHOWS;
  if ((guide?.cityCount || 0) < PRICE_GUIDE_MIN_CITIES && !residency) reasons.push(EXCLUSION_REASONS.BELOW_CITY_THRESHOLD);
  if (!(guide?.publishableCount > 0)) reasons.push(EXCLUSION_REASONS.NO_PUBLISHABLE_DESTINATION);
  if ((guide?.snapshotReadyCount || 0) < PRICE_GUIDE_MIN_SNAPSHOT_READY_SHOWS) reasons.push(EXCLUSION_REASONS.BELOW_PRICE_COVERAGE_THRESHOLD);
  if (guide?.publishableCount > 0 && !(guide?.comparableCount > 0)) reasons.push(EXCLUSION_REASONS.NO_PRICE_COMPARISON);
  return { indexable: reasons.length === 0, reasons };
}

/**
 * Venue-page gate.
 *
 * @param {{ showCount: number, artistCount: number, publishableCount: number, comparableCount: number }} venue
 * @returns {GateDecision}
 */
export function venueGate(venue) {
  const reasons = [];
  if (VENUE_SEARCH_HOLDOUT_SLUGS.has(String(venue?.slug || ""))) reasons.push(EXCLUSION_REASONS.OWNER_SEARCH_HOLDOUT);
  if (!venue?.showCount) reasons.push(EXCLUSION_REASONS.NO_UPCOMING_SHOWS);
  else if (venue.showCount < VENUE_MIN_SHOWS) reasons.push(EXCLUSION_REASONS.BELOW_SHOW_THRESHOLD);
  if ((venue?.artistCount || 0) < VENUE_MIN_ARTISTS) reasons.push(EXCLUSION_REASONS.BELOW_ARTIST_THRESHOLD);
  if (!(venue?.publishableCount > 0)) reasons.push(EXCLUSION_REASONS.NO_PUBLISHABLE_DESTINATION);
  else if (!(venue?.comparableCount > 0)) reasons.push(EXCLUSION_REASONS.NO_PRICE_COMPARISON);
  else if (venue.comparableCount < VENUE_MIN_COMPARABLE_SHOWS) reasons.push(EXCLUSION_REASONS.BELOW_PRICE_COVERAGE_THRESHOLD);
  return { indexable: reasons.length === 0, reasons };
}

/**
 * Artist-city gate — the data-derived half only. The caller applies the
 * editorial half (is the artist itself indexable_with_substantial_content?),
 * exactly as it already does for the artist page.
 *
 * @param {{ showCount: number, publishableCount: number, comparableCount: number, pricedCount: number, artistCityCount: number }} artistCity
 *   `artistCityCount` is how many cities the artist has upcoming shows in.
 * @returns {GateDecision}
 */
/**
 * The publishable-show threshold for one artist-city page: the original two
 * shows for a page established on 2026-12-21, three for any newer page.
 *
 * @param {{ artistSlug?: string, slug?: string }} artistCity
 * @returns {number}
 */
export function artistCityMinShows(artistCity) {
  return ARTIST_CITY_ESTABLISHED_KEYS.has(`${artistCity?.artistSlug || ""}/${artistCity?.slug || ""}`)
    ? ARTIST_CITY_MIN_SHOWS
    : ARTIST_CITY_NEW_PAGE_MIN_SHOWS;
}

export function artistCityGate(artistCity) {
  const reasons = [];
  const publishable = artistCity?.publishableCount || 0;
  if (!artistCity?.showCount) reasons.push(EXCLUSION_REASONS.NO_UPCOMING_SHOWS);
  if (publishable < 1) reasons.push(EXCLUSION_REASONS.NO_PUBLISHABLE_DESTINATION);
  else if (publishable < artistCityMinShows(artistCity)) reasons.push(EXCLUSION_REASONS.BELOW_SHOW_THRESHOLD);
  if (publishable >= 1 && !(artistCity?.pricedCount > 0)) reasons.push(EXCLUSION_REASONS.NO_LISTED_PRICE);
  if (artistCity?.showCount && (artistCity?.artistCityCount || 0) < ARTIST_CITY_MIN_ARTIST_CITIES) reasons.push(EXCLUSION_REASONS.DUPLICATES_ARTIST_PAGE);
  if (ARTIST_CITY_SEARCH_HOLDOUT_KEYS.has(`${artistCity?.artistSlug || ""}/${artistCity?.slug || ""}`)) reasons.push(EXCLUSION_REASONS.OWNER_SEARCH_HOLDOUT);
  return { indexable: reasons.length === 0, reasons };
}
