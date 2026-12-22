// /api/out Ticombo lane: dark by default, Partnerize link built at click time,
// only exact ticombo.com event pages, never an untracked redirect.
import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestGet } from '../functions/api/out.js';

const EVENT_URL = 'https://www.ticombo.com/en/discover/event/olivia-rodrigo-the-unraveled-tour-2701131900';
const event = (overrides = {}) => ({
  id: 'tm-olivia-rodrigo-2027-inglewood-aaaa', artist_slug: 'olivia-rodrigo', artist_name: 'Olivia Rodrigo',
  city: 'Inglewood', venue: 'Intuit Dome', datetime_iso: '2027-01-13T19:00:00Z', status: 'announced',
  ticombo_url: EVENT_URL,
  provider_links: { ticombo: { url: EVENT_URL, verified: true, last_verified_at: '2026-12-22' } },
  ...overrides
});
function assetsFor(events) {
  return { fetch: async (request) => {
    const p = new URL(request.url).pathname;
    if (p === '/data/events.json') return new Response(JSON.stringify(events));
    if (p === '/data/artists.json') return new Response(JSON.stringify([{ slug: 'olivia-rodrigo', name: 'Olivia Rodrigo' }]));
    return new Response('', { status: 404 });
  } };
}
async function click(ev, env = {}) {
  const request = new Request(`https://tourticketcompare.com/api/out?showId=${encodeURIComponent(ev.id)}&provider=ticombo&sourcePath=/artists/olivia-rodrigo`, { headers: { 'user-agent': 'Mozilla/5.0' } });
  const response = await onRequestGet({ request, env: { ASSETS: assetsFor([ev]), ...env } });
  return { status: response.status, location: response.headers.get('Location'), body: response.status === 302 ? '' : await response.json() };
}

test('dark by default: no flag, or no camref, never redirects', async () => {
  assert.equal((await click(event())).status, 400);
  assert.equal((await click(event(), { TICOMBO_PUBLIC_ENABLED: 'true' })).body.status, 'provider_not_configured');
  assert.equal((await click(event(), { TICOMBO_CAMREF: '1011l6yNFV' })).body.status, 'provider_not_configured');
});

test('enabled: Partnerize link with the stored event URL as destination', async () => {
  const r = await click(event(), { TICOMBO_PUBLIC_ENABLED: 'true', TICOMBO_CAMREF: '1011l6yNFV' });
  assert.equal(r.status, 302);
  assert.equal(r.location, `https://ticombo.prf.hn/click/camref:1011l6yNFV/destination:${encodeURIComponent(EVENT_URL)}`);
});

test('click id becomes pubref only under the existing Sub ID switch', async () => {
  const r = await click(event(), { TICOMBO_PUBLIC_ENABLED: 'true', TICOMBO_CAMREF: '1011l6yNFV', OUT_CLICK_ID_SUBID_ENABLED: 'true' });
  assert.equal(r.status, 302);
  assert.match(r.location, /^https:\/\/ticombo\.prf\.hn\/click\/camref:1011l6yNFV\/pubref:[A-Za-z0-9_-]+\/destination:/);
});

test('unverified provenance and non-event URLs are refused', async () => {
  const env = { TICOMBO_PUBLIC_ENABLED: 'true', TICOMBO_CAMREF: '1011l6yNFV' };
  assert.equal((await click(event({ provider_links: {} }), env)).status, 400);
  for (const bad of ['https://www.ticombo.com/en', 'https://www.ticombo.com/en/discover/event/x?a=1', 'https://evil.example/en/discover/event/x', 'http://www.ticombo.com/en/discover/event/x', 'https://ticombo.com.evil.example/en/discover/event/x']) {
    const r = await click(event({ ticombo_url: bad, provider_links: { ticombo: { url: bad, verified: true } } }), env);
    assert.equal(r.status, 400, bad);
  }
});
