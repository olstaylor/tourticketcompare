// Ticombo button gating on pages: dark by default, link only, always last.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { eventPublishableLaneSlugs } from '../functions/[[path]].js';
import { isSingleShowListing } from './apply-ticombo-links.mjs';
import { PROVIDER_LANES, providerConfiguredTest } from './lib/event-link-coverage.mjs';

const events = JSON.parse(readFileSync(new URL('../public/data/events.json', import.meta.url), 'utf8'));
const withTicombo = events.filter((e) => e.ticombo_url && e.provider_links?.ticombo?.verified === true);
const upcoming = withTicombo.filter((e) => Date.parse(e.datetime_iso) > Date.now() + 2 * 86400000 && eventPublishableLaneSlugs(e, { TICOMBO_PUBLIC_ENABLED: 'true', TICOMBO_CAMREF: '1011l6yNFV' }).length > 0);
const ON = { TICOMBO_PUBLIC_ENABLED: 'true', TICOMBO_CAMREF: '1011l6yNFV' };

test('data: Ticombo links are US-only, https ticombo.com event pages with verified provenance', () => {
  assert.ok(withTicombo.length > 100, `${withTicombo.length} events carry a Ticombo link`);
  for (const e of withTicombo) {
    assert.match(e.country, /^United States/i, e.id);
    assert.match(e.ticombo_url, /^https:\/\/www\.ticombo\.com\/[a-z]{2}(?:-[a-z]{2})?\/discover\/event\/[a-z0-9-]+$/i, e.id);
    assert.equal(e.provider_links.ticombo.url, e.ticombo_url);
  }
});

test('dark by default: no Ticombo button without flag and camref', () => {
  const sample = upcoming.slice(0, 40);
  for (const e of sample) {
    assert.ok(!eventPublishableLaneSlugs(e, {}).includes('ticombo'), e.id);
    assert.ok(!eventPublishableLaneSlugs(e, { TICOMBO_PUBLIC_ENABLED: 'true' }).includes('ticombo'), 'flag without camref');
    assert.ok(!eventPublishableLaneSlugs(e, { TICOMBO_CAMREF: '1011l6yNFV' }).includes('ticombo'), 'camref without flag');
  }
});

test('enabled: Ticombo appears, last, and leaves the other sellers in the same order', () => {
  let shown = 0;
  for (const e of upcoming.filter((_, i) => i % 5 === 0)) {
    const off = eventPublishableLaneSlugs(e, {});
    const on = eventPublishableLaneSlugs(e, ON);
    assert.ok(on.includes('ticombo'), e.id);
    assert.equal(on[on.length - 1], 'ticombo', 'last, below every other seller');
    assert.deepEqual(on.filter((s) => s !== 'ticombo'), off, 'other sellers unchanged and unreordered');
    shown += 1;
  }
  assert.ok(shown > 50);
});

test('unverified provenance or a non-event URL never shows a button', () => {
  const e = upcoming[0];
  assert.ok(!eventPublishableLaneSlugs({ ...e, provider_links: { ...e.provider_links, ticombo: { ...e.provider_links.ticombo, verified: false } } }, ON).includes('ticombo'));
  assert.ok(!eventPublishableLaneSlugs({ ...e, ticombo_url: 'https://www.ticombo.com/en' }, ON).includes('ticombo'));
});

test('data: no link goes to a multi-day ticket, pass, package or bundle page', () => {
  for (const e of withTicombo) {
    assert.ok(isSingleShowListing({ event_name: e.artist_name, event_full_name: '', deep_link: e.ticombo_url }), `${e.id} links to ${e.ticombo_url}`);
  }
});

test('coverage mirror: the Ticombo lane needs the same flag and camref as the renderer', () => {
  assert.ok(PROVIDER_LANES.some((lane) => lane.slug === 'ticombo'));
  const configured = providerConfiguredTest({ providers: [{ slug: 'ticombo', public_enabled: true }] }, {});
  assert.equal(configured('ticombo'), false);
  assert.equal(providerConfiguredTest({ providers: [{ slug: 'ticombo', public_enabled: true }] }, { TICOMBO_PUBLIC_ENABLED: 'true' })('ticombo'), false);
  assert.equal(providerConfiguredTest({ providers: [{ slug: 'ticombo', public_enabled: true }] }, { TICOMBO_CAMREF: '1011l6yNFK' })('ticombo'), false);
  assert.equal(providerConfiguredTest({ providers: [{ slug: 'ticombo', public_enabled: true }] }, { TICOMBO_PUBLIC_ENABLED: 'true', TICOMBO_CAMREF: '1011l6yNFK' })('ticombo'), true);
});
