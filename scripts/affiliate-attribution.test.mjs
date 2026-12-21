import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { runInNewContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import { normalizeBrowserIntentId } from '../functions/_browser-intent.js';
import { sanitizeMetadata } from '../functions/api/analytics.js';
import { summarizeBrowserIntentPairs, buildStatements as buildFunnelStatements } from './report-commercial-funnel.mjs';
import { onRequestGet, REDIRECT_BURST_MAX } from '../functions/api/out.js';
import {
  buildAttributionStatements, buildD1Statements, indexClickRows,
  matchSubIdAttribution, normalizeAction, assertReadOnlySql, summarizeAttributedArtists, parseArgs
} from './report-affiliate-performance.mjs';

test('artist earnings keep source pages, currencies and action states separate', () => {
  const order = (id, state, payout, currency = 'GBP', extra = {}) => ({
    actionId: id, artistSlug: 'olivia-rodrigo', sourcePath: '/artists/olivia-rodrigo/ticket-prices',
    provider: 'stubhub-international', state, payout, payoutKnown: true, currency, ...extra
  });
  const rows = summarizeAttributedArtists([
    order('a', 'APPROVED', 10), order('b', 'PENDING', 20), order('c', 'REVERSED', -5),
    order('d', 'APPROVED', 30, 'USD'),
    order('e', 'APPROVED', 4, 'GBP', { sourcePath: '/artists/olivia-rodrigo/tickets/london-united-kingdom' }),
    order('f', 'APPROVED', 8, 'GBP', { artistSlug: 'bruno-mars' }),
    order('g', 'UNKNOWN', 2), order('h', 'APPROVED', 6, 'GBP', { artistSlug: null })
  ], ['olivia-rodrigo']);
  assert.equal(rows.length, 3);
  const guide = rows.find(row => row.currency === 'GBP' && row.source_path.endsWith('ticket-prices'));
  assert.deepEqual(guide.states.APPROVED, { actions: 1, payout: 10, missing_payout: 0 });
  assert.equal(guide.states.PENDING.payout, 20);
  assert.equal(guide.states.REVERSED.payout, -5);
  assert.equal(guide.states.UNKNOWN.actions, 1);
  assert.equal(rows.find(row => row.currency === 'USD').states.APPROVED.payout, 30);
  assert.equal(summarizeAttributedArtists([]).length, 0, 'no match does not manufacture a zero-revenue artist row');
});

test('missing payouts and currencies cannot become artist earnings; a sourced zero can', () => {
  const base = { artistSlug: 'don-omar', provider: 'ticketnetwork', state: 'APPROVED', currency: 'USD' };
  for (const raw of [undefined, null, '', ' ', 'not-a-number']) {
    const normalized = normalizeAction({ Payout: raw });
    const [row] = summarizeAttributedArtists([{ ...base, payout: normalized.payout, payoutKnown: normalized.payoutKnown }]);
    assert.equal(row.states.APPROVED.payout, null);
    assert.equal(row.states.APPROVED.missing_payout, 1);
  }
  const zero = normalizeAction({ Payout: '0' });
  assert.equal(summarizeAttributedArtists([{ ...base, ...zero, state: 'APPROVED' }])[0].states.APPROVED.payout, null, 'a missing currency still withholds money');
  assert.equal(summarizeAttributedArtists([{ ...base, payout: zero.payout, payoutKnown: zero.payoutKnown }])[0].states.APPROVED.payout, 0);
  assert.equal(summarizeAttributedArtists([{ ...base, payout: 10, payoutKnown: true }, { ...base, payout: 0, payoutKnown: false }])[0].states.APPROVED.payout, null, 'a partial known sum is not a complete earned total');
});

test('artist filter is explicit and only accepts artist slugs', () => {
  assert.deepEqual(parseArgs(['--attributed-artists', 'olivia-rodrigo,bruno-mars,olivia-rodrigo']).attributedArtists, ['olivia-rodrigo', 'bruno-mars']);
  for (const value of ['', ',olivia-rodrigo', 'https://other.test', 'olivia-rodrigo,']) assert.throws(() => parseArgs(['--attributed-artists', value]));
  assert.throws(() => parseArgs(['--attributed-artists']));
});

const event = {
  id: 'tm-test-artist-2026-berlin-abc123', artist_slug: 'test-artist',
  city: 'Berlin', venue: 'Test Arena', datetime_iso: '2026-11-19T19:00:00+01:00',
  verification_status: 'human_verified', ticketmaster_event_id: 'ABC123',
  ticketmaster_url: 'https://www.ticketmaster.de/test-artist-berlin/event/ABC123',
  seatgeek_url: 'https://seatgeek.com/test-artist-tickets/concert/9876543',
  provider_links: { ticketmaster: { verified: true }, seatgeek: { verified: true } }
};
const campaigns = new Map([['9012', 'seatgeek'], ['2322', 'ticketnetwork']]);

test('click receipts record the visit source only with a valid intent token and never change the redirect', async () => {
  const { db, env, request } = fixture();
  try {
    const id = '0123456789abcdef0123456789abcdef';
    const base = `showId=${event.id}&provider=seatgeek`;
    const withToken = await onRequestGet({ request: request(`${base}&browserIntentId=${id}&visitRef=${encodeURIComponent('https://chatgpt.com')}&visitUtmSource=x`), env });
    const plain = await onRequestGet({ request: request(base), env });
    const spoof = await onRequestGet({ request: request(`${base}&visitRef=${encodeURIComponent('https://chatgpt.com')}`), env });
    const own = await onRequestGet({ request: request(`${base}&browserIntentId=${id}&visitRef=${encodeURIComponent('https://tourticketcompare.com')}`), env });
    const junk = await onRequestGet({ request: request(`${base}&browserIntentId=${id}&visitRef=javascript:alert(1)&visitUtmMedium=%3Cscript%3E`), env });
    const dests = [withToken, plain, spoof, own, junk].map(r => new URL(r.headers.get('Location')).searchParams.toString());
    for (const d of dests) assert.equal(d.includes('visit'), false);
    const rows = db.prepare("SELECT acquisition_source, utm_source, utm_medium, metadata_json FROM analytics_events WHERE event_name='outbound_click' ORDER BY id").all();
    assert.equal(rows[0].acquisition_source, 'ai_assistant');
    assert.equal(rows[0].utm_source, 'x');
    assert.equal(JSON.parse(rows[0].metadata_json).visitReferrer, 'https://chatgpt.com');
    assert.equal(rows[1].acquisition_source, null);
    assert.equal(rows[2].acquisition_source, null);
    assert.equal(rows[3].acquisition_source, 'direct');
    assert.equal(rows[4].acquisition_source, 'direct');
    assert.equal(rows[4].utm_medium, null);
    // Campaign is recorded only with a valid token, validated like source/medium, and never reaches the destination.
    const camp = await onRequestGet({ request: request(`${base}&browserIntentId=${id}&visitUtmCampaign=eagles-sphere-jan`), env });
    const noTok = await onRequestGet({ request: request(`${base}&visitUtmCampaign=eagles-sphere-jan`), env });
    const bad = await onRequestGet({ request: request(`${base}&browserIntentId=${id}&visitUtmCampaign=%3Cscript%3E`), env });
    for (const r of [camp, noTok, bad]) assert.equal(new URL(r.headers.get('Location')).searchParams.toString().includes('eagles'), false);
    const c = db.prepare("SELECT utm_campaign FROM analytics_events WHERE event_name='outbound_click' ORDER BY id").all().map(r => r.utm_campaign);
    assert.deepEqual(c.slice(5), ['eagles-sphere-jan', null, null]);
    assert.deepEqual(c.slice(0, 5), [null, null, null, null, null]);
  } finally { db.close(); }
});

test('intent tokens stay TTC-only and cannot alter an approved destination', async () => {
  const { db, env, request } = fixture();
  try {
    const id = '0123456789abcdef0123456789abcdef';
    const response = await onRequestGet({ request: request(`showId=${event.id}&provider=seatgeek&browserIntentId=${id}`), env });
    assert.equal(response.status, 302);
    assert.equal(new URL(response.headers.get('Location')).searchParams.has('browserIntentId'), false);
    const click = db.prepare("SELECT * FROM analytics_events WHERE event_name='outbound_click'").get();
    assert.equal(JSON.parse(click.metadata_json).browserIntentId, id);
    assert.notEqual(click.click_id, id);
    db.prepare('INSERT INTO analytics_events (created_at,event_name,provider,event_id,metadata_json) VALUES (?,?,?,?,?)').run(click.created_at, 'provider_click', click.provider, click.event_id, JSON.stringify({ browserIntentId: id }));
    const sql = buildFunnelStatements({ since: '', until: '' }).find(statement => statement.key === 'browserIntentPairs').sql;
    db.prepare('INSERT INTO analytics_events (created_at,event_name,metadata_json) VALUES (?,?,?)').run(click.created_at, 'provider_click', '{malformed');
    const pairs = db.prepare(sql).all();
    assert.equal(summarizeBrowserIntentPairs(pairs).matched, 1);
    db.prepare('INSERT INTO analytics_events (created_at,event_name,provider,event_id,metadata_json) VALUES (?,?,?,?,?)').run(click.created_at, 'provider_click', click.provider, click.event_id, JSON.stringify({ browserIntentId: id }));
    assert.equal(summarizeBrowserIntentPairs(db.prepare(sql).all()).ambiguous, 1);
    assert.deepEqual(sanitizeMetadata({ browserIntentId: id }), { browserIntentId: id });
    for (const bad of [null, 12, ` ${id}`, `${id}x`, id.toUpperCase(), 'https://evil.example']) {
      assert.equal(normalizeBrowserIntentId(bad), null);
      assert.deepEqual(sanitizeMetadata({ browserIntentId: bad }), {});
    }
  } finally { db.close(); }
});

test('receipt-only token groups stay out of the intent match rate; empty input is unavailable', () => {
  const pair = { intents: 1, receipts: 1, blocked: 0, provider_min: 'seatgeek', provider_max: 'seatgeek', event_min: 'e1', event_max: 'e1', first_at: '2026-11-20T10:00:00Z', last_at: '2026-11-20T10:00:01Z' };
  const automated = { ...pair, intents: 0 };
  const result = summarizeBrowserIntentPairs([pair, automated, automated, automated]);
  assert.equal(result.matched, 1);
  assert.equal(result.receipt_only, 3);
  assert.equal(result.unmatched, 3);
  assert.equal(result.intent_groups, 1);
  assert.equal(result.intent_match_rate, 1);
  const none = summarizeBrowserIntentPairs([automated]);
  assert.equal(none.intent_match_rate, null);
  assert.equal(none.conversion_rate, null);
});

test('intent matching rejects duplicates, missing receipts, tuple and timing mismatches', () => {
  const pair = { intents: 1, receipts: 1, blocked: 0, provider_min: 'seatgeek', provider_max: 'seatgeek', event_min: 'event1', event_max: 'event1', client_source_path: '/artists/test-artist', client_landing_path: '/blog/test-guide', first_at: '2026-10-09T10:00:00Z', last_at: '2026-10-09T10:00:01Z' };
  const result = summarizeBrowserIntentPairs([pair, { ...pair, intents: 2 }, { ...pair, receipts: 0 }, { ...pair, provider_max: 'vivid-seats' }, { ...pair, event_max: 'event2' }, { ...pair, last_at: '2026-10-09T10:06:00Z' }]);
  assert.equal(result.matched, 1);
  assert.equal(result.ambiguous, 1);
  assert.equal(result.unmatched, 1);
  assert.equal(result.intent_only, 1);
  assert.equal(result.receipt_only, 0);
  assert.equal(result.intent_groups, 6, 'all six groups carry a client intent');
  assert.equal(result.intent_match_rate, 1 / 6);
  assert.equal(result.conversion_rate, null);
  assert.equal(result.tuple_mismatch, 2);
  assert.equal(result.timing_mismatch, 1);
  assert.equal(result.conversion_rate, null);
  assert.deepEqual(result.by_client_page, [{ source_path: '/artists/test-artist', landing_path: '/blog/test-guide', provider: 'seatgeek', matched_events: 1 }]);
  assert.equal(JSON.stringify(result).includes('intent_id'), false);
  const unknown = summarizeBrowserIntentPairs([{ ...pair, client_source_path: null, client_landing_path: '' }]);
  assert.equal(unknown.by_client_page[0].source_path, '(unknown)');
  assert.equal(unknown.by_client_page[0].landing_path, '(unknown)');
  assert.equal(summarizeBrowserIntentPairs([{ ...pair, event_min: '', event_max: '', artist_min: 'one', artist_max: 'two' }]).matched, 0);
  assert.equal(summarizeBrowserIntentPairs([{ ...pair, event_min: '', event_max: '', artist_min: '', artist_max: '' }]).matched, 0);
  assert.equal(summarizeBrowserIntentPairs([{ ...pair, event_min: '', event_max: '', artist_min: 'one', artist_max: 'one' }]).matched, 1);
  const blocked = summarizeBrowserIntentPairs([{ ...pair, receipts: 0, blocked: 1 }]);
  assert.equal(blocked.blocked, 1);
  assert.equal(blocked.unmatched, 0);
  const ranked = summarizeBrowserIntentPairs([pair, pair, { ...pair, client_source_path: '/second' }, { ...pair, client_source_path: '/second' }, { ...pair, client_source_path: '/single' }], { top: 1, minClicks: 2 });
  assert.equal(ranked.matched, 5);
  assert.equal(ranked.by_client_page.length, 1);
  assert.equal(ranked.by_client_page[0].matched_events, 2);
});
test('production shell handler sends the same nonce in its beacon and native CTA', () => {
  const source = readFileSync(new URL('../public/shell.js', import.meta.url), 'utf8');
  const listeners = new Map();
  const beacons = [];
  const ga4 = [];
  const timers = [];
  let accepted = false;
  let href = '/api/out?showId=event1&provider=seatgeek';
  const original = href;
  const cta = { dataset: { ctaProvider: 'seatgeek', ctaShowId: 'event1', ctaArtist: 'test-artist' }, getAttribute: () => href, setAttribute: (key, value) => { href = value; }, closest: () => null };
  const document = { referrer: '', querySelector: () => null, getElementById: () => null, addEventListener: (name, listener) => listeners.set(name, listener) };
  const window = { location: new URL('https://tourticketcompare.com/artists/test-artist'), crypto: webcrypto, ttcConsent: { accepted: () => accepted }, setTimeout: callback => timers.push(callback), gtag: (...args) => ga4.push(args) };
  runInNewContext(source, { window, document, navigator: { sendBeacon: (url, body) => beacons.push(JSON.parse(body)) }, sessionStorage: { getItem: () => null, setItem: () => {} }, URL, URLSearchParams, Uint8Array });
  const click = listeners.get('click');
  click({ target: { closest: () => cta }, isTrusted: true, button: 0 });
  assert.equal(href, original);
  assert.equal(beacons.at(-1).metadata.browserIntentId, undefined);
  while (timers.length) timers.shift()();
  accepted = true;
  click({ target: { closest: () => cta }, isTrusted: true, button: 0 });
  const nonce = beacons.at(-1).metadata.browserIntentId;
  assert.equal(normalizeBrowserIntentId(nonce), nonce);
  assert.equal(new URL(href, window.location.origin).searchParams.get('browserIntentId'), nonce);
  assert.equal(ga4.some(args => JSON.stringify(args).includes(nonce)), false);
  while (timers.length) timers.shift()();
  assert.equal(href, original);
});

test('direct Ticketmaster and malformed tokens retain checked destinations without a forwarded intent ID', async () => {
  for (const token of ['0123456789abcdef0123456789abcdef', 'malformed-token']) {
    const { db, env, request } = fixture();
    try {
      const response = await onRequestGet({ request: request(`showId=${event.id}&provider=ticketmaster&browserIntentId=${token}`), env });
      assert.equal(response.status, 302);
      assert.equal(response.headers.get('Location'), event.ticketmaster_url);
      const click = db.prepare("SELECT * FROM analytics_events WHERE event_name='outbound_click'").get();
      assert.equal(click.impact_reconciliation_eligible, 0);
      assert.equal(JSON.parse(click.metadata_json).browserIntentId, normalizeBrowserIntentId(token) || undefined);
      assert.equal(new URL(response.headers.get('Location')).searchParams.has('subId1'), false);
      assert.equal(new URL(response.headers.get('Location')).searchParams.has('browserIntentId'), false);
    } finally { db.close(); }
  }
});

test('browser activation is consented, native, TTC-only and restores the link', () => {
  const source = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  const body = source.slice(source.indexOf('function attachBrowserIntent('), source.indexOf('\ndocument.addEventListener("click", (event) => {', source.indexOf('function attachBrowserIntent(')));
  let accepted = true;
  const timers = [];
  const window = { location: { origin: 'https://tourticketcompare.com', href: 'https://tourticketcompare.com/artists/test-artist' }, crypto: webcrypto, ttcConsent: { accepted: () => accepted }, setTimeout: callback => timers.push(callback) };
  const FUNNEL_SESSION = { referrer: 'https://chatgpt.com', utmSource: 'x', utmMedium: 'social', utmCampaign: 'eagles-sphere-jan' };
  const attach = runInNewContext(`${body}; attachBrowserIntent`, { window, URL, Uint8Array, FUNNEL_SESSION });
  let href = '/api/out?showId=event1&provider=seatgeek';
  const cta = { getAttribute: () => href, setAttribute: (key, value) => { href = value; } };
  const original = href;
  const id = attach(cta, { isTrusted: true, button: 0 });
  assert.equal(normalizeBrowserIntentId(id), id);
  assert.equal(new URL(href, window.location.origin).searchParams.get('browserIntentId'), id);
  const sent = new URL(href, window.location.origin).searchParams;
  assert.deepEqual([sent.get('visitRef'), sent.get('visitUtmSource'), sent.get('visitUtmMedium'), sent.get('visitUtmCampaign')], ['https://chatgpt.com', 'x', 'social', 'eagles-sphere-jan']);
  assert.equal(sent.get('showId'), 'event1');
  timers.shift()();
  assert.equal(href, original);
  accepted = false;
  assert.equal(attach(cta, { isTrusted: true, button: 0 }), null);
  accepted = true;
  assert.equal(attach(cta, { isTrusted: false, button: 0 }), null);
  assert.equal(attach(cta, { isTrusted: true, button: 1 }), null);
  href = 'https://evil.example/api/out';
  assert.equal(attach(cta, { isTrusted: true, button: 0 }), null);
  assert.equal(href, 'https://evil.example/api/out');
});
function fixture() {
  const db = new DatabaseSync(':memory:');
  for (const file of ['0001_demand', '0002_analytics_click_fields', '0008_analytics_commercial_funnel', '0009_impact_reconciliation_eligibility']) {
    db.exec(readFileSync(new URL(`../migrations/${file}.sql`, import.meta.url), 'utf8'));
  }
  const env = {
    DEMAND_DB: { prepare: sql => ({ bind: (...values) => ({ run: async () => db.prepare(sql.replace(/\?\d+/g, '?')).run(...values) }) }) },
    ASSETS: { fetch: async () => Response.json([event]) },
    IMPACT_SEATGEEK_BASE_TRACKING_URL: 'https://seatgeek.pxf.io/c/1234/5678/9012',
    OUT_CLICK_ID_SUBID_ENABLED: 'true'
  };
  const request = (query = `showId=${event.id}&provider=seatgeek&sourcePath=/cities/berlin-germany&ctaLocation=event_card`) =>
    new Request(`https://tourticketcompare.com/api/out?${query}`, { headers: { 'user-agent': 'Mozilla/5.0', 'cf-connecting-ip': '203.0.113.7', 'sec-fetch-user': '?1' } });
  return { db, env, request };
}
function lookup(db, actions) {
  return indexClickRows(buildAttributionStatements(actions).flatMap(statement => {
    assertReadOnlySql(statement.sql);
    return db.prepare(statement.sql).all();
  }));
}

test('redirect → one stored click → eligible same-provider action with commercial dimensions', async () => {
  const { db, env, request } = fixture();
  try {
    const response = await onRequestGet({ request: request(), env });
    assert.equal(response.status, 302);
    const url = new URL(response.headers.get('Location'));
    assert.equal(url.origin + url.pathname, env.IMPACT_SEATGEEK_BASE_TRACKING_URL);
    assert.equal(url.searchParams.get('u'), event.seatgeek_url);
    const rows = db.prepare("SELECT * FROM analytics_events WHERE event_name = 'outbound_click'").all();
    assert.equal(rows.length, 1);
    const click = rows[0];
    assert.equal(url.searchParams.get('subId1'), click.click_id);
    assert.equal(click.impact_reconciliation_eligible, 1);
    assert.equal(click.is_affiliate, 1);
    assert.ok(Number.isFinite(Date.parse(click.created_at)));
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM analytics_events WHERE event_name = 'outbound_attempt' AND click_id = ?").get(click.click_id).n, 1);
    // Action arrives in a later reporting window. The click still joins.
    const actions = [normalizeAction({ Id: 'fixture-action', CampaignId: '9012', SubId1: click.click_id, State: 'PENDING', Payout: '3', Currency: 'USD' })];
    const result = matchSubIdAttribution(actions, lookup(db, actions), campaigns);
    assert.deepEqual(result.matched, [{ actionId: 'fixture-action', state: 'PENDING', payout: 3, payoutKnown: true, currency: 'USD',
      clickId: click.click_id, artistSlug: event.artist_slug, eventId: event.id, provider: 'seatgeek',
      clickedAt: click.created_at, sourcePath: '/cities/berlin-germany', ctaLocation: 'event_card' }]);
    const totals = db.prepare(buildD1Statements({ since: '2099-01-01T00:00:00.000Z', until: '2099-02-01T00:00:00.000Z' })[0].sql).all();
    assert.equal(totals.length, 0, 'activity totals retain their own window');
    const currentTotals = db.prepare(buildD1Statements({})[0].sql).all();
    assert.equal(currentTotals[0].clicks, 1);
    assert.equal(currentTotals[0].eligible_clicks, 1);
  } finally { db.close(); }
});

test('default-off and direct redirects still work; unsafe destinations never get a success row', async () => {
  const { db, env, request } = fixture();
  try {
    const response = await onRequestGet({ request: request(), env: { ...env, OUT_CLICK_ID_SUBID_ENABLED: 'false' } });
    assert.equal(response.status, 302);
    assert.equal(new URL(response.headers.get('Location')).searchParams.has('subId1'), false);
    const click = db.prepare("SELECT * FROM analytics_events WHERE event_name = 'outbound_click'").get();
    const actions = [normalizeAction({ Id: 'not-propagated', CampaignId: '9012', SubId1: click.click_id })];
    const result = matchSubIdAttribution(actions, lookup(db, actions), campaigns);
    assert.equal(result.matched.length, 0);
    assert.equal(result.coverage.not_eligible, 1);
    const plain = await onRequestGet({ request: request(`showId=${event.id}&provider=ticketmaster`), env });
    assert.equal(plain.headers.get('Location'), event.ticketmaster_url);
    for (const destination of ['https://evil.example/tickets', 'http://127.0.0.1/private', 'https://seatgeek.com.evil.example/tickets']) {
      const unsafe = await onRequestGet({ request: request(`artistSlug=beyonce&provider=seatgeek&deepLink=${encodeURIComponent(destination)}`), env });
      assert.equal(unsafe.status, 400);
      assert.equal(unsafe.headers.get('Location'), null);
    }
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM analytics_events WHERE event_name = 'outbound_click'").get().n, 2);
  } finally { db.close(); }
});

test('attribution rejects missing, historical, ambiguous and wrong-provider evidence explicitly', () => {
  const id = '0123456789abcdef01234567';
  const click = { click_id: id, provider: 'seatgeek', impact_reconciliation_eligible: 1 };
  const action = normalizeAction({ Id: 'fixture', SubId1: id, CampaignId: '9012' });
  for (const [actions, index, reason] of [
    [[{ ...action, subId1: null }], indexClickRows([click]), 'no_sub_id'],
    [[{ ...action, subId1: "' OR 1=1 --" }], indexClickRows([click]), 'invalid_sub_id'],
    [[action], new Map(), 'click_not_found'],
    [[action], indexClickRows([click, click, click]), 'ambiguous_click_id'],
    [[action], indexClickRows([{ ...click, impact_reconciliation_eligible: null }]), 'not_eligible'],
    [[{ ...action, campaignId: 'unknown' }], indexClickRows([click]), 'campaign_unmapped'],
    [[{ ...action, campaignId: '2322' }], indexClickRows([click]), 'provider_mismatch']
  ]) {
    const result = matchSubIdAttribution(actions, index, campaigns);
    assert.equal(result.matched.length, 0);
    assert.equal(result.coverage[reason], 1, reason);
  }
});

test('indexed lookup batches all IDs beyond 5,000 and ignores unsafe/non-TTC values', () => {
  const actions = Array.from({ length: 5001 }, (_, i) => ({ subId1: i.toString(16).padStart(24, '0') }));
  const statements = buildAttributionStatements([...actions, actions[0], { subId1: "' OR 1=1 --" }]);
  assert.equal(statements.length, 51);
  assert.match(statements.at(-1).sql, new RegExp(actions.at(-1).subId1));
  assert.equal(statements.map(s => s.sql).join('').includes('LIMIT'), false);
  statements.forEach(s => assertReadOnlySql(s.sql));
  assert.deepEqual(buildAttributionStatements([]), []);
});

test('burst guard: redirects keep working but a visitor stops getting receipts after the limit; other visitors are unaffected', async () => {
  const { db, env, request } = fixture();
  try {
    env.DEMAND_DB = { prepare: sql => ({ bind: (...values) => {
      const run = async () => db.prepare(sql.replace(/\?\d+/g, '?')).run(...values);
      const first = async () => db.prepare(sql.replace(/\?\d+/g, '?')).get(...values);
      return { run, first };
    } }) };
    const fromIp = (ip) => new Request(`https://tourticketcompare.com/api/out?showId=${event.id}&provider=seatgeek&sourcePath=/cities/berlin-germany&ctaLocation=event_card`, { headers: { 'user-agent': 'Mozilla/5.0', 'cf-connecting-ip': ip, 'sec-fetch-user': '?1' } });
    const locations = new Set();
    for (let i = 0; i < 9; i += 1) {
      const response = await onRequestGet({ request: fromIp('203.0.113.50'), env });
      assert.equal(response.status, 302, 'the redirect is never withheld');
      locations.add(new URL(response.headers.get('Location')).origin);
    }
    assert.equal(locations.size, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM analytics_events WHERE event_name = 'outbound_click'").get().n, REDIRECT_BURST_MAX, 'only the first receipts are recorded');
    const other = await onRequestGet({ request: fromIp('198.51.100.9'), env });
    assert.equal(other.status, 302);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM analytics_events WHERE event_name = 'outbound_click'").get().n, REDIRECT_BURST_MAX + 1, 'a different visitor still gets a receipt');
  } finally { db.close(); }
});
