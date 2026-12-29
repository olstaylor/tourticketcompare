#!/usr/bin/env node
// Batch onboarding proposal (proposal-only; never writes data files).
//
// Builds a reviewed-manifest candidate list for onboarding new artists at
// batch scale (10–20 per PR). For each candidate artist name it captures the
// SeatGeek performer identity (id + canonical performer-page URL) from the
// SeatGeek /2/performers API, and — when TICKETMASTER_API_KEY is present —
// the Ticketmaster Discovery attraction id + API-provided canonical artist
// URL. URLs are ALWAYS captured from API responses, never constructed from
// artist names (SAFE_PUBLISHING_RULES).
//
// The output manifest is the input to scripts/promote-artists-batch.mjs and
// to the human spot-check pass: every row carries needs_human_check: true and
// nothing publishes until a human browser-verifies the batch and the promote
// script is run with --write.
//
// Usage:
//   node scripts/propose-onboarding-batch.mjs --names-file <txt with one artist name per line>
//   node scripts/propose-onboarding-batch.mjs --names "Dua Lipa,Coldplay"
//   node scripts/propose-onboarding-batch.mjs --self-test
//
// Options:
//   --names <a,b,c>       Comma-separated artist names
//   --names-file <path>   File with one artist name per line (# comments ok);
//                         "Name<TAB>attractionId" pins the Ticketmaster identity
//   --output <path>       Manifest path (default artifacts/onboarding/batch-<date>.json)
//   --limit <n>           Max candidates to process (default 20)
//   --delay-ms <n>        Delay between API requests (default 350)
//   --allow-existing-shells  Permit re-capture for slugs that exist in
//                            artists.json as unpromoted review_required shells
//                            (manifests live in gitignored artifacts/, so the
//                            capture is lost between the Shell and Promote
//                            phases whenever the working environment is
//                            recycled). Promoted/indexable slugs stay excluded.
//   --self-test           Offline checks only; no API calls
//
// Environment:
//   SEATGEEK_CLIENT_ID     Required for SeatGeek lookups
//   SEATGEEK_CLIENT_SECRET Optional; sent server-side, always redacted
//   TICKETMASTER_API_KEY   Optional; enables Ticketmaster Discovery capture
//   TTC_TODAY              Optional YYYY-MM-DD override for deterministic runs

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slugify } from './lib/slugify.mjs';
import { COLLISION_PATTERN, parseDenylist, screenCandidate } from './lib/artist-screen.mjs';
import { checkArtistPrices, upcomingEventsFromTicketmaster } from './lib/artist-price-check.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTISTS_PATH = path.join(root, 'public/data/artists.json');

// Same-name collision traps (shared with the forecast and the auto-promote
// screen in scripts/lib/artist-screen.mjs).

function today() {
  const override = String(process.env.TTC_TODAY || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(override) ? override : new Date().toISOString().slice(0, 10);
}

function normalizeName(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function exactNameMatch(candidateName, apiName) {
  return normalizeName(candidateName) === normalizeName(apiName);
}

function parseArgs(argv) {
  const args = { limit: 20, delayMs: 350, selfTest: false, names: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--names') args.names.push(...String(argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean));
    else if (a === '--names-file') args.namesFile = argv[++i];
    else if (a === '--output') args.output = argv[++i];
    else if (a === '--limit') args.limit = Math.max(1, Number(argv[++i]) || 20);
    else if (a === '--delay-ms') args.delayMs = Math.max(0, Number(argv[++i]) || 350);
    else if (a === '--allow-existing-shells') args.allowExistingShells = true;
    else if (a === '--self-test') args.selfTest = true;
    else if (a === '-h' || a === '--help') args.help = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function redact(url) {
  return String(url).replace(/(client_id|client_secret|apikey)=[^&]+/gi, '$1=<redacted>');
}

// SeatGeek performer lookup by name: exact normalized-name match wins; the
// API's own slug/url are captured verbatim.
async function lookupSeatGeekPerformer(name, credentials) {
  const params = new URLSearchParams({ q: name, per_page: '10', client_id: credentials.clientId });
  if (credentials.clientSecret) params.set('client_secret', credentials.clientSecret);
  const data = await fetchJson(`https://api.seatgeek.com/2/performers?${params.toString()}`);
  const performers = Array.isArray(data?.performers) ? data.performers : [];
  const isExact = (p) => exactNameMatch(name, p?.name) && !COLLISION_PATTERN.test(String(p?.name || ''));
  // SeatGeek's text search ranks short names ("Eagles", "Journey", "Beck")
  // below tributes and lookalikes, so the real performer can be missing from
  // the first page. Ask once more by the performer slug; the result must still
  // be an exact-name match, so this only finds what the search should have.
  if (!performers.some(isExact)) {
    const bySlug = new URLSearchParams({ slug: slugify(name), client_id: credentials.clientId });
    if (credentials.clientSecret) bySlug.set('client_secret', credentials.clientSecret);
    const extra = await fetchJson(`https://api.seatgeek.com/2/performers?${bySlug.toString()}`).catch(() => null);
    for (const p of Array.isArray(extra?.performers) ? extra.performers : []) {
      if (!performers.some((q) => q?.id === p?.id)) performers.push(p);
    }
  }
  const exact = performers.filter(isExact);
  if (!exact.length) return { match: null, candidates: performers.slice(0, 5).map((p) => ({ id: p.id, name: p.name })) };
  // Two exact-name performers are ambiguous: never pick one by score, which can
  // reorder between calls. The row is excluded and a human resolves it.
  if (exact.length > 1) return { match: null, ambiguous: true, candidates: exact.slice(0, 5).map((x) => ({ id: x.id, name: x.name })) };
  const p = exact[0];
  const url = typeof p?.url === 'string' && /^https:\/\/(www\.)?seatgeek\.com\//i.test(p.url) ? p.url : null;
  if (!p?.id || !url) return { match: null, candidates: exact.slice(0, 5).map((x) => ({ id: x.id, name: x.name })) };
  return {
    match: {
      performer_id: p.id,
      api_name: p.name,
      url,
      num_upcoming_events: Number(p?.num_upcoming_events) || 0,
      score: typeof p?.score === 'number' ? p.score : null
    },
    candidates: []
  };
}

// Ticketmaster storefront hosts, mirroring the allowlist in
// functions/api/out.js and scripts/promote-artists-batch.mjs. Never widen this
// to a generic ticketmaster.* pattern.
const TICKETMASTER_STOREFRONT_DOMAINS = [
  'ticketmaster.com',
  'ticketmaster.ca',
  'ticketmaster.co.uk',
  'ticketmaster.es',
  'ticketmaster.de',
  'ticketmaster.nl',
  'ticketmaster.se',
  'ticketmaster.pl',
  'ticketmaster.be',
  'ticketmaster.it'
];

// Discovery returns attraction `url` values that are sometimes already Impact
// affiliate links (host ticketmaster.evyy.net) wrapping the real destination in
// a `u=` param — for the same attraction it varies between calls. The registry
// must hold the plain storefront URL only; affiliate wrapping happens at
// runtime in /api/out, and Ticketmaster is an unmonetized link source anyway.
// Mirrors resolveTicketmasterUrl() in scripts/propose-artists.mjs.
export function resolveTicketmasterArtistUrl(value) {
  let current = String(value ?? '').trim();
  if (!current) return null;
  for (let depth = 0; depth < 4; depth += 1) {
    let parsed;
    try {
      parsed = new URL(current);
    } catch {
      return null;
    }
    if (/(^|\.)evyy\.net$/i.test(parsed.hostname)) {
      const target = String(parsed.searchParams.get('u') || '').trim();
      if (!target) return null;
      current = target;
      continue;
    }
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const allowed = TICKETMASTER_STOREFRONT_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
    return allowed ? parsed.toString() : null;
  }
  return null;
}

// Ticketmaster Discovery attraction lookup: exact normalized-name match only;
// the Discovery record's own url is captured (storefront ids differ from
// Discovery ids, so hand-building URLs is forbidden) after any affiliate
// wrapper is stripped and the destination host is checked against the
// storefront allowlist. A wrapped or off-allowlist destination yields no
// capture rather than a URL the promote step would reject.
const AMBIGUOUS_PIN = Symbol('ambiguous-pin');

async function lookupTicketmasterAttraction(name, apiKey, expectedId = '') {
  const exactName = (a) => exactNameMatch(name, a?.name) && !COLLISION_PATTERN.test(String(a?.name || ''));
  let pinned;
  if (expectedId) {
    // A pinned id (from the forecast) is re-fetched by id, so it is found
    // however far down a keyword search it would rank, and must still be an
    // exact-name, non-collision record.
    const params = new URLSearchParams({ apikey: apiKey });
    const record = await fetchJson(`https://app.ticketmaster.com/discovery/v2/attractions/${encodeURIComponent(expectedId)}.json?${params.toString()}`);
    pinned = record && String(record.id) === expectedId && exactName(record) ? [record] : [];
  } else {
    // Unpinned: more than one exact-name record is ambiguous and captures nothing.
    const params = new URLSearchParams({ keyword: name, size: '10', apikey: apiKey });
    const data = await fetchJson(`https://app.ticketmaster.com/discovery/v2/attractions.json?${params.toString()}`);
    pinned = (data?._embedded?.attractions || []).filter(exactName);
  }
  if (pinned.length !== 1) {
    console.error(`  (ticketmaster identity for "${name}" ${expectedId ? `could not be recaptured for forecast id ${expectedId}` : 'is missing or ambiguous'} — no capture)`);
    return null;
  }
  const a = pinned[0];
  const url = resolveTicketmasterArtistUrl(a?.url);
  if (!a?.id || !url) return null;
  return {
    attraction_id: a.id,
    api_name: a.name,
    url,
    upcoming_events: Number(a?.upcomingEvents?._total) || 0,
    // Verbatim Discovery classification, the only genre fact an auto shell may state.
    genre: String(a?.classifications?.[0]?.genre?.name || '').trim(),
    // Verbatim Discovery classification, used by the screen's music-only and
    // tribute checks.
    segment: String(a?.classifications?.[0]?.segment?.name || '').trim(),
    sub_type: String(a?.classifications?.[0]?.subType?.name || '').trim()
  };
}

// Slugs a manifest row may not target. By default every existing slug is
// blocked (the classic pre-shell propose run). With allowExistingShells, an
// unpromoted review_required shell (no verified providers) may be re-captured
// — the same state promote-artists-batch.mjs requires — so a lost manifest
// can be regenerated between the Shell and Promote phases.
function blockedSlugSet(artists, allowExistingShells) {
  const blocked = new Set();
  for (const a of artists) {
    const slug = slugify(a?.slug);
    if (!slug) continue;
    const unpromotedShell = a?.indexing_status === 'review_required'
      && !a?.demoted
      && (!Array.isArray(a?.verified_providers) || a.verified_providers.length === 0);
    if (!allowExistingShells || !unpromotedShell) blocked.add(slug);
  }
  return blocked;
}

/** Titles a candidate must not repeat. A re-captured shell never collides with its own. */
function titlesOfOthers(catalogArtists, slug) {
  return new Set(catalogArtists.filter((a) => a?.slug !== slug).map((a) => a?.seo_title).filter(Boolean));
}

async function probeStatus(url) {
  if (!url) return 0;
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'TourTicketCompare-link-check' } });
    return res.status;
  } catch {
    return 0;
  }
}

// Fetches what the screen needs for one row: the attraction's upcoming
// Ticketmaster events (one Discovery call) and both artist pages' status.
async function screenRow(row, sg, tm, tmApiKey, { denylist, catalogArtists, delayMs, requestedNames = new Set(), credentials = null }) {
  let tmEvents = [];
  if (tm && tmApiKey) {
    await sleep(delayMs);
    // Every page, so D3/D4 see the whole tour, not its first 200 dates. A
    // partial fetch screens nothing (an empty list fails D3/D4 closed).
    try {
      for (let page = 0, pages = 1; page < pages && page < 5; page += 1) {
        const params = new URLSearchParams({ attractionId: tm.attraction_id, size: '200', page: String(page), sort: 'date,asc', apikey: tmApiKey });
        const data = await fetchJson(`https://app.ticketmaster.com/discovery/v2/events.json?${params.toString()}`);
        tmEvents.push(...(data?._embedded?.events || []));
        pages = Number(data?.page?.totalPages) || 1;
        if (page + 1 < pages && page + 1 >= 5) throw new Error(`more than 5 pages of events`);
        if (page + 1 < pages) await sleep(delayMs);
      }
    } catch (err) {
      tmEvents = [];
      console.error(`  (ticketmaster events lookup failed for "${row.name}": ${redact(err.message)})`);
    }
  }
  const urlStatus = { seatgeek: await probeStatus(sg?.match?.url), ticketmaster: await probeStatus(tm?.url) };
  // D6: real listed prices for this artist on the seller feeds the site prices
  // from (Impact catalogs; SeatGeek's API returns no price stats for this
  // account). A failed lookup stays null, which the screen holds.
  let pricedListings = null;
  let medianPrice = null;
  // Only a price on one of the artist's own upcoming Ticketmaster events counts (exact date, city, venue).
  const priced = await checkArtistPrices(row.name, { events: upcomingEventsFromTicketmaster(tmEvents) }).catch(() => null);
  if (priced) ({ count: pricedListings, median: medianPrice } = priced);
  return screenCandidate({
    name: row.name,
    slug: row.slug,
    sg: sg?.match,
    tm: tm && { attraction_id: tm.attraction_id, api_name: tm.api_name, segment: tm.segment, sub_type: tm.sub_type },
    tmEvents,
    denylist,
    urlStatus,
    existingTitles: titlesOfOthers(catalogArtists, row.slug),
    requested: requestedNames.has(normalizeName(row.name)),
    pricedListings,
    medianPrice
  });
}

function buildRow(name, existingSlugs, sg, tm) {
  if (COLLISION_PATTERN.test(name)) {
    return { name, exclusion: 'name matches the collision pattern (tribute/parking/etc.) — never onboard automatically' };
  }
  if (!sg?.match) {
    return {
      name,
      exclusion: sg?.ambiguous
        ? 'more than one exact-name SeatGeek performer — identity ambiguous'
        : 'no exact-name SeatGeek performer match — identity unresolved',
      seatgeek_candidates: sg?.candidates || []
    };
  }
  const slug = slugify(sg.match.api_name);
  if (!slug) return { name, exclusion: 'could not derive a slug from the API name' };
  if (existingSlugs.has(slug)) {
    return { name, slug, exclusion: 'slug already present in artists.json' };
  }
  return {
    name: sg.match.api_name,
    slug,
    seatgeek: {
      performer_id: sg.match.performer_id,
      url: sg.match.url,
      num_upcoming_events: sg.match.num_upcoming_events,
      score: sg.match.score,
      exact_name_match: true
    },
    ticketmaster: tm
      ? { attraction_id: tm.attraction_id, url: tm.url, upcoming_events: tm.upcoming_events, genre: tm.genre || '', exact_name_match: true }
      : null,
    confidence: tm ? 'seatgeek+ticketmaster exact-name' : 'seatgeek exact-name only',
    needs_human_check: true,
    exclusion: null
  };
}

function selfTest() {
  const checks = [];
  const ok = (label, cond) => checks.push([label, Boolean(cond)]);

  ok('exact name match is accent/case-insensitive', exactNameMatch('ROSALÍA', 'Rosalia'));
  ok('exact name match rejects different artists', !exactNameMatch('Bruno Mars', 'Bruno Mars Tribute'));
  ok('collision pattern catches tribute acts', COLLISION_PATTERN.test('The Ultimate Bruno Mars Tribute'));
  ok('collision pattern catches parking listings', COLLISION_PATTERN.test('PARKING: Morgan Wallen'));
  ok('collision pattern leaves real names alone', !COLLISION_PATTERN.test('Morgan Wallen'));

  // Discovery returns attraction urls affiliate-wrapped for this account, and
  // inconsistently so — the same attraction can come back clean on one call and
  // wrapped on the next. Before this guard the wrapper was captured verbatim,
  // and promote-artists-batch.mjs then rejected the row on its host allowlist,
  // blocking the artist with a confusing "ticketmaster url" reason.
  ok(
    'affiliate-wrapped attraction url is unwrapped to the plain storefront page',
    resolveTicketmasterArtistUrl(
      'https://ticketmaster.evyy.net/c/6059518/264167/4272?u=https%3A%2F%2Fwww.ticketmaster.com%2Ftyla-tickets%2Fartist%2F2918912'
    ) === 'https://www.ticketmaster.com/tyla-tickets/artist/2918912'
  );
  ok(
    'unwrapped url never retains the affiliate host',
    !String(resolveTicketmasterArtistUrl('https://ticketmaster.evyy.net/c/1/2/3?u=https%3A%2F%2Fwww.ticketmaster.com%2Fx')).includes('evyy')
  );
  ok(
    'clean storefront url is kept verbatim',
    resolveTicketmasterArtistUrl('https://www.ticketmaster.com/doja-cat-tickets/artist/2062205') ===
      'https://www.ticketmaster.com/doja-cat-tickets/artist/2062205'
  );
  ok(
    'wrapper pointing at a non-ticketmaster destination is dropped',
    resolveTicketmasterArtistUrl('https://ticketmaster.evyy.net/c/1/2/3?u=https%3A%2F%2Fwww.axs.com%2Fx') === null
  );
  ok('wrapper without a destination param is dropped', resolveTicketmasterArtistUrl('https://ticketmaster.evyy.net/c/1/2/3') === null);
  ok('non-allowlisted regional storefront is dropped', resolveTicketmasterArtistUrl('https://www.ticketmaster.com.mx/artist/1') === null);
  ok('host merely containing ticketmaster is dropped', resolveTicketmasterArtistUrl('https://ticketmaster.evil.com/x') === null);
  ok('http is dropped', resolveTicketmasterArtistUrl('http://www.ticketmaster.com/artist/1') === null);
  ok('empty url is dropped', resolveTicketmasterArtistUrl('') === null);

  const shellFixtures = [
    { slug: 'promoted-artist', indexing_status: 'indexable_with_substantial_content', verified_providers: ['ticketmaster', 'seatgeek'] },
    { slug: 'shell-artist', indexing_status: 'review_required', verified_providers: [] }
  ];
  ok('default blocks every existing slug', blockedSlugSet(shellFixtures, false).has('shell-artist') && blockedSlugSet(shellFixtures, false).has('promoted-artist'));
  ok('--allow-existing-shells unblocks unpromoted review_required shells only', !blockedSlugSet(shellFixtures, true).has('shell-artist') && blockedSlugSet(shellFixtures, true).has('promoted-artist'));

  const titled = [{ slug: 'shell', seo_title: 'Shell Tickets' }, { slug: 'other', seo_title: 'Other Tickets' }];
  ok('a shell does not collide with its own title, only with others', !titlesOfOthers(titled, 'shell').has('Shell Tickets') && titlesOfOthers(titled, 'shell').has('Other Tickets'));
  ok('a demoted artist stays blocked', blockedSlugSet([{ slug: 'gone', indexing_status: 'review_required', verified_providers: [], demoted: { reason: 'x' } }], true).has('gone'));

  const existing = new Set(['bruno-mars']);
  const sgMatch = { match: { performer_id: 1, api_name: 'New Artist', url: 'https://seatgeek.com/new-artist-tickets', num_upcoming_events: 5, score: 0.7 }, candidates: [] };
  ok('ambiguous SeatGeek identity is excluded, not guessed', /ambiguous/.test(buildRow('Twin', new Set(), { match: null, ambiguous: true, candidates: [{ id: 1 }, { id: 2 }] }, null).exclusion));
  ok('existing slug is excluded', buildRow('Bruno Mars', existing, { match: { performer_id: 6148, api_name: 'Bruno Mars', url: 'https://seatgeek.com/bruno-mars-tickets', num_upcoming_events: 1, score: 1 } }, null).exclusion !== null);
  ok('unresolved identity is excluded', buildRow('Somebody', existing, { match: null, candidates: [] }, null).exclusion !== null);
  const row = buildRow('New Artist', existing, sgMatch, null);
  ok('clean candidate carries needs_human_check', row.exclusion === null && row.needs_human_check === true);
  ok('clean candidate keeps the API url verbatim', row.seatgeek.url === 'https://seatgeek.com/new-artist-tickets');

  const failed = checks.filter(([, pass]) => !pass);
  for (const [label, pass] of checks) console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}`);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed.`);
  process.exit(failed.length ? 1 : 0);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('See the header comment in scripts/propose-onboarding-batch.mjs for usage.');
    return;
  }
  if (args.selfTest) return selfTest();

  let names = [...args.names];
  const pinnedTm = new Map();
  const requestedNames = new Set();
  if (args.namesFile) {
    const raw = await fs.readFile(path.resolve(args.namesFile), 'utf8');
    for (const line of raw.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))) {
      // Optional third column "requested" marks an owner-named artist from
      // data/artist-requests.json (screenCandidate's relaxed D3/D4).
      const [name, id = '', flag = ''] = line.split('\t').map((part) => part.trim());
      names.push(name);
      // Keyed by normalized name: buildRow() swaps row.name for SeatGeek's
      // canonical spelling (ROSALÍA → Rosalia), which D1 already accepts.
      if (flag === 'requested') requestedNames.add(normalizeName(name));
      // One name forecast under two different ids is ambiguous: pin neither.
      if (id) pinnedTm.set(name, pinnedTm.has(name) && pinnedTm.get(name) !== id ? AMBIGUOUS_PIN : id);
    }
  }
  names = [...new Set(names)].slice(0, args.limit);
  if (!names.length) {
    console.error('No candidate names given. Pass --names or --names-file (or run --self-test).');
    process.exit(2);
  }

  const clientId = String(process.env.SEATGEEK_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.SEATGEEK_CLIENT_SECRET || '').trim();
  if (!clientId) {
    console.error('SEATGEEK_CLIENT_ID is required — SeatGeek identity capture is the anchor of batch onboarding.');
    process.exit(2);
  }
  const tmApiKey = String(process.env.TICKETMASTER_API_KEY || '').trim();
  const credentials = { clientId, clientSecret };

  const artists = JSON.parse(await fs.readFile(ARTISTS_PATH, 'utf8'));
  const existingSlugs = blockedSlugSet(artists, Boolean(args.allowExistingShells));
  const catalog = JSON.parse(await fs.readFile(path.join(root, 'public/data/catalog.json'), 'utf8'));
  const screenContext = {
    // Fail closed: without the brand-safety denylist no candidate is screened.
    denylist: parseDenylist(await fs.readFile(path.join(root, 'data/artist-denylist.json'), 'utf8')),
    catalogArtists: catalog.artists || [],
    delayMs: args.delayMs,
    requestedNames,
    credentials
  };

  const rows = [];
  for (const name of names) {
    await sleep(args.delayMs);
    let sg = { match: null, candidates: [] };
    try {
      sg = await lookupSeatGeekPerformer(name, credentials);
    } catch (err) {
      rows.push({ name, exclusion: `SeatGeek lookup failed: ${err.message}` });
      continue;
    }
    let tm = null;
    if (tmApiKey && sg.match) {
      await sleep(args.delayMs);
      try {
        if (pinnedTm.get(name) === AMBIGUOUS_PIN) console.error(`  (ticketmaster identity for "${name}" is ambiguous: forecast lists it under two ids — no capture)`);
        else tm = await lookupTicketmasterAttraction(name, tmApiKey, pinnedTm.get(name) || '');
      } catch (err) {
        console.error(`  (ticketmaster lookup failed for "${name}": ${err.message} — proceeding SeatGeek-only)`);
      }
    }
    const row = buildRow(name, existingSlugs, sg, tm);
    // Auto-promote screen (criteria D1–D6). Informational in this propose-only
    // script: it records whether the row would qualify, and never promotes.
    if (!row.exclusion) row.screen = await screenRow(row, sg, tm, tmApiKey, screenContext);
    if (requestedNames.has(normalizeName(name)) || requestedNames.has(normalizeName(row.name))) row.requested = true;
    rows.push(row);
  }

  const included = rows.filter((r) => !r.exclusion);
  const excluded = rows.filter((r) => r.exclusion);
  const manifest = {
    generated_at: today(),
    source: 'propose-onboarding-batch.mjs — SeatGeek /2/performers (+ optional Ticketmaster Discovery attractions), exact-name matches only, URLs captured from API responses',
    ticketmaster_capture_enabled: Boolean(tmApiKey),
    needs_human_check: true,
    artists: included,
    excluded
  };

  const outputPath = path.resolve(args.output || path.join(root, 'artifacts/onboarding', `batch-${today()}.json`));
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, `${JSON.stringify(manifest, null, 2)}\n`);

  console.log(`\nManifest written: ${path.relative(root, outputPath)}`);
  console.log(`  included: ${included.length}   excluded: ${excluded.length}`);
  for (const r of included) console.log(`  + ${r.slug}  (SG performer ${r.seatgeek.performer_id}, ${r.seatgeek.num_upcoming_events} upcoming${r.ticketmaster ? `; TM ${r.ticketmaster.attraction_id}` : '; no TM capture'})  screen: ${r.screen?.eligible ? 'would qualify' : `held (${(r.screen?.reasons || []).join('; ')})`}`);
  for (const r of excluded) console.log(`  - ${r.name}: ${r.exclusion}`);
  console.log('\nNext: create shells for the included slugs (manual shell PR),');
  console.log('human-review the manifest, then run scripts/promote-artists-batch.mjs --manifest <path>.');
}

main().catch((err) => {
  console.error(`propose-onboarding-batch failed: ${redact(err.message || String(err))}`);
  process.exit(2);
});
