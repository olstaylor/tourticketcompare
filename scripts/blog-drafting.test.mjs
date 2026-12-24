// The article process: refuse weak topics for free, work figures out in code,
// score what is written, and never publish. No test here touches the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { interestByArtist, considerTopic, cleanHistory, evidenceNumbers, priceHistorySql, dayLabel } from './lib/article-questions.mjs';
import { SCORECARD, PASS_SCORE, PRE_STANDARD_POSTS, EDITORIAL_KEYS, editorialRecordLines, dullnessProblems, editorialProblems, judgeReview } from './lib/editorial-standard.mjs';
import { MODEL, EFFORT, MAX_CALLS, MAX_ESTIMATED_USD, OUTPUT_LIMITS, anthropicClient, assembleArticle, boundedOverlap, changedShows, checkDraft, generateArticle,
  listEditorialPrs, prBody, remoteMismatches, reserveTopic, spentUsd } from './lib/blog-drafting.mjs';
import { draftRun, parseTopics, summarise } from './draft-blog-article.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const now = Date.parse('2027-01-10T12:00:00Z');
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const show = (slug, name, n, days, city, venue) => ({
  id: `${slug}-${n}`, artist_slug: slug, artist_name: name, city, venue, country: 'United States Of America', timezone: 'America/New_York', status: 'on-sale',
  // 8pm local on the day `days` from now.
  datetime_iso: new Date(Date.parse(`${iso(now + (days + 1) * DAY)}T01:00:00Z`)).toISOString().replace('.000Z', 'Z'),
  ticketmaster_discovery_event_id: `G5v0Z9abc${String(n).padStart(4, '0')}`, source_url: `https://www.ticketmaster.com/x/event/0A00${n}`, ticketmaster_url: `https://www.ticketmaster.com/x/event/0A00${n}`
});
const act = (slug, name) => ({ slug, name, indexing_status: 'indexable_with_substantial_content' });
const row = (event, day, price) => ({ event_id: event.id, observed_date: day, price });

// An eight-night run: the same nights are dear now and a month ago.
const nights = [40, 42, 47, 49, 54, 56, 61, 63].map((days, n) => show('run-act', 'Run Act', n + 1, days, 'Boston', 'Harbour Hall'));
const nightPrices = [[300, 310], [280, 260], [120, 130], [160, 150], [110, 115], [170, 180], [115, 125], [210, 205]];
const nightRows = nights.flatMap((e, i) => [row(e, iso(now), nightPrices[i][0]), row(e, iso(now - 30 * DAY), nightPrices[i][1])]);
// A tour with twelve played shows in six cities, most of them dearer by the day before.
const cities = ['Austin', 'Boston', 'Chicago', 'Denver', 'Miami', 'Seattle'];
const played = Array.from({ length: 12 }, (_, i) => show('wait-act', 'Wait Act', i + 1, -(5 + i * 3), cities[i % 6], `${cities[i % 6]} Arena`));
const ahead = Array.from({ length: 6 }, (_, i) => show('wait-act', 'Wait Act', 50 + i, 30 + i, cities[i], `${cities[i]} Arena`));
const waitRows = [
  ...played.flatMap((e, i) => { const day = Date.parse(iso(now - (5 + i * 3) * DAY)); const end = i < 2 ? 80 : 140;
    return [row(e, iso(day - 30 * DAY), 100), row(e, iso(day - 7 * DAY), 110), row(e, iso(day - DAY), end)]; }),
  ...ahead.map((e) => row(e, iso(now), 130))
];
const source = { artists: [act('run-act', 'Run Act'), act('wait-act', 'Wait Act')], events: [...nights, ...played, ...ahead], documents: [] };
const history = async (slug) => (slug === 'run-act' ? nightRows : waitRows);
const night = considerTopic({ question: 'which-night', artistSlug: 'run-act', source, rows: nightRows, now, named: true });

const good = () => ({
  title: 'Run Act: which night costs least?', seo_title: 'Run Act: which night costs least',
  description: `The lowest-priced Run Act night in Boston was $110 on Vivid Seats, while the dearest was $300.`,
  summary: 'The later nights cost far less than the opening pair.', new_information: 'The same nights were dear a month ago.',
  body: `Skip the opening pair. ${dayLabel(iso(now + 54 * DAY))} was listed at $110 a ticket on Vivid Seats, and the first night was $300.\n\n## The opening nights carry the premium\n\nThe pattern was the same a month ago, so this is not one odd listing. If you can travel later in the run, two tickets cost $380 less.\n\n{{TABLE}}\n\n## Pay more only for a fixed date\n\nIf your weekend is already booked, the dearer night may still be the right one. Compare every night on the [Run Act page](/artists/run-act) and check the total at checkout.`
});
const full = Object.fromEntries(SCORECARD.map((item) => [item.key, item.max - (item.max > 5 ? 1 : 0)]));
const passing = () => ({ scores: { ...full }, hard_fails: [], issues: [], cut: [], reader_takeaway: 'Choose a later night.' });
const scripted = (...answers) => { const calls = []; return { usage: [{ estimatedUsd: 0.1 }], calls, request: async (system, payload, limit) => { calls.push({ system, payload, limit }); const next = answers.shift(); if (next instanceof Error) throw next; return next; } }; };

// ---- Before any spend ----

test('a question another page answers is refused, with that page named', () => {
  for (const question of ['tour-dates', 'cheapest-city']) {
    const decision = considerTopic({ question, artistSlug: 'run-act', source, rows: nightRows, now, named: true });
    assert.equal(decision.go, false);
    assert.equal(decision.answeredBy, '/artists/run-act');
  }
  const documents = [{ status: 'published', file: 'content/blog/x.md', path: '/blog/x', relatedArtists: ['run-act'], title: 'Choosing a Run Act night', body: '' }];
  assert.equal(considerTopic({ question: 'which-night', artistSlug: 'run-act', source: { ...source, documents }, rows: nightRows, now, named: true }).answeredBy, '/blog/x');
});

test('no buyer interest, no evidence and no clear answer are each refused', () => {
  const ask = (question, artistSlug, rows, extra = { named: true }) => considerTopic({ question, artistSlug, source, rows, now, ...extra });
  assert.match(ask('which-night', 'run-act', nightRows, {}).reason, /no recent buyer interest/);
  assert(ask('which-night', 'run-act', nightRows, { clickers: 3 }).go);
  assert(!ask('which-night', 'run-act', nightRows, { clickers: 2 }).go);
  assert.deepEqual([...interestByArtist([{ event_id: 'run-act-1', n: 2 }, { event_id: 'run-act-2', n: 2 }, { event_id: 'wait-act-1', n: 1 }, { event_id: 'gone', n: 9 }], source.events)], [['run-act', 4]]);
  assert.match(ask('which-night', 'run-act', []).reason, /recent Vivid Seats price/);
  assert.match(ask('which-night', 'wait-act', waitRows).reason, /no venue has/);
  assert.match(ask('which-night', 'run-act', nights.flatMap((e) => [row(e, iso(now), 100), row(e, iso(now - 30 * DAY), 100)])).reason, /too close in price/);
  // Dear nights now were cheap a month ago: the advice would not last.
  assert.match(ask('which-night', 'run-act', nights.flatMap((e, i) => [row(e, iso(now), 100 + i * 30), row(e, iso(now - 30 * DAY), 400 - i * 30)])).reason, /changed too much/);
  assert.match(ask('wait-or-buy', 'run-act', nightRows).reason, /only 0 played/);
  const flat = waitRows.map((r) => ({ ...r, price: 100 }));
  assert.match(ask('wait-or-buy', 'wait-act', flat).reason, /no clear answer/);
  assert.match(ask('which-night', 'nobody', []).reason, /unknown/);
  assert.match(considerTopic({ question: 'fun-facts', artistSlug: 'run-act', source, rows: [], now }).reason, /not a question/);
});

test('code works out the comparisons', () => {
  assert(night.go);
  const text = night.evidence.findings.join('\n');
  assert.match(text, /at \$110\. The dearest is .* at \$300, 2\.7 times/);
  assert.match(text, /\$190 a ticket, or \$380 for two/);
  assert.match(text, /3 of the 3 lowest-priced nights/);
  assert.equal(night.evidence.table.split('\n').length, 10);
  // A run over ten nights prints a block table; both models still get every night.
  const long = [...nights, ...[68, 70, 75].map((days, n) => show('run-act', 'Run Act', 30 + n, days, 'Boston', 'Harbour Hall'))];
  const longRun = considerTopic({ question: 'which-night', artistSlug: 'run-act', source: { ...source, events: long }, now, named: true,
    rows: [...nightRows, ...long.slice(8).flatMap((e, i) => [row(e, iso(now), 220 + i), row(e, iso(now - 30 * DAY), 225 + i)])] }).evidence;
  assert.match(longRun.table, /^\| Nights \|/);
  assert.equal(longRun.every_date.split('\n').length, 11);
  assert(longRun.shows.every((s) => longRun.every_date.includes(dayLabel(s.date))));
  const wait = considerTopic({ question: 'wait-or-buy', artistSlug: 'wait-act', source, rows: waitRows, now, named: true });
  assert(wait.go);
  assert.match(wait.evidence.findings[0], /2 of 12 lower, 10 higher, 0 about the same; typical change up 40%/);
  assert.match(wait.evidence.findings[2], /typical saving was \$20 a ticket \(2 shows\).*extra cost was \$40 \(10 shows\)/);
  // Every show rose: no "biggest fall" is offered.
  const rose = considerTopic({ question: 'wait-or-buy', artistSlug: 'wait-act', source, rows: waitRows.map((r) => ({ ...r, price: r.price === 80 ? 140 : r.price })), now, named: true });
  assert.doesNotMatch(rose.evidence.findings.join('\n'), /Biggest fall/);
  assert.match(rose.evidence.findings[2], /saved more than 2% at no show/);
  assert.equal(rose.evidence.every_date.split('\n').length, 12);
  assert.match(wait.evidence.table, /Up 25% or more \| 10 \|/);
  assert.match(wait.evidence.findings.at(-1), /^The final month before the first of them, in Austin, starts on /);
  assert(evidenceNumbers(wait.evidence).has('$40') && !evidenceNumbers(wait.evidence).has('$41'));
});

test('placeholder prices are dropped and a bad slug never reaches SQL', () => {
  const { byEvent, dropped } = cleanHistory([row(nights[0], '2027-01-01', 400), row(nights[0], '2027-01-02', 20), row(nights[0], '2027-01-03', 390), row(nights[0], '2027-01-04', 0)]);
  assert.equal(dropped, 1);
  assert.deepEqual(byEvent.get(nights[0].id).map((r) => r.price), [400, 390]);
  assert.throws(() => priceHistorySql("x' OR 1=1"), /invalid/);
});

// ---- The standard ----

test('the scorecard fails a wrong, duplicate or dull article whatever it totals', () => {
  assert.equal(SCORECARD.reduce((sum, item) => sum + item.max, 0), 100);
  assert(judgeReview(passing()).pass);
  assert.equal(judgeReview({ ...passing(), hard_fails: ['answered_by_existing_page'] }).pass, false);
  // 90 of 100, but nothing original in it.
  const dull = judgeReview({ ...passing(), scores: { ...Object.fromEntries(SCORECARD.map((i) => [i.key, i.max])), originality: 5 } });
  assert(dull.score >= PASS_SCORE && !dull.pass);
  for (const broken of [{}, null, { scores: full }, { ...passing(), scores: { ...full, concise: 9 } }]) assert.equal(judgeReview(broken).pass, false);
});

test('template copies, filler, late answers, stacked caveats and price dumps fail', () => {
  const text = (artist, city, price) => `${artist} tickets in ${city} were $${price} at the last check on one site.\n\n## What the table shows\n\nThe lowest listing for ${artist} in ${city} was $${price} at that time. Each row is the next date in that city on one site. A listing can sell at any moment after the check was made. Prices at the seller include its own fees where the seller says so.`;
  const other = [{ slug: 'first', body: text('Doja Cat', 'Kansas City', 90) }];
  assert(dullnessProblems({ body: text('Riley Green', 'Tulsa', 45) }, other).some((p) => p.includes('the same as first')));
  assert.deepEqual(dullnessProblems({ slug: 'price-index-january-2027', body: text('Riley Green', 'Tulsa', 45) }, [{ ...other[0], slug: 'price-index-december-2026' }]), []);
  const has = (body, pattern) => assert(dullnessProblems({ body }).some((p) => pattern.test(p)), String(pattern));
  has("Whether you're travelling or not, here is the price.", /filler/);
  has('This guide explains the prices.', /talks about the site/);
  has('word '.repeat(90), /opening paragraph/);
  has('The answer.\n\n## Is it worth it?', /question/);
  has(`The answer.\n\n${'It is not a forecast. '.repeat(6)}`, /caveats/);
  has(`The answer.\n\n${'| a | b |\n'.repeat(40)}`, /table rows/);
});

test('no route publishes a new article without the record; the exempt list matches what was live', async () => {
  const post = { slug: 'new-post', frontMatter: {}, body: 'The answer is $90.\n\n## A finding\n\nChoose that one.' };
  assert.equal(editorialProblems(post).length, EDITORIAL_KEYS.length);
  const record = { buyer_question: 'q', new_information: 'n', buyer_decision: 'd', editorial_score: 85, editorial_reviewer: 'Ollie' };
  assert.deepEqual(editorialProblems({ ...post, frontMatter: record }), []);
  assert.match(editorialProblems({ ...post, frontMatter: { ...record, editorial_score: 79 } }).join(), /80 to 100/);
  assert.equal(editorialProblems({ ...post, frontMatter: { ...record, buyer_question: 'TODO the question' } }).length, 1);
  assert.deepEqual(parseYaml(editorialRecordLines(record).join('\n')), record, 'a refresh can carry the record over unchanged');
  assert.equal(PRE_STANDARD_POSTS.size, 51, 'nothing is ever added to the exempt list');
  for (const builder of ['build-blog-content.mjs', 'build-guide-content.mjs']) assert.match(await fs.readFile(path.join(root, 'scripts', builder), 'utf8'), /problems\.push\(\.\.\.editorialProblems\(/);
  assert.doesNotMatch(await fs.readFile(path.join(root, '.github/workflows/artist-city-reports.yml'), 'utf8'), /--publish/);
});

// ---- Writing and review ----

test('a sound draft passes the checks and compiles as a draft with its record', () => {
  assert.deepEqual(checkDraft(good(), night.evidence), []);
  const markdown = assembleArticle(good(), night.evidence, { date: '2027-01-10', score: 91 });
  const fm = parseYaml(markdown.split('---\n')[1]);
  assert.equal(fm.status, 'draft');
  assert.equal(fm.editorial_score, 91);
  assert.deepEqual(fm.related_artists, ['run-act']);
  assert(markdown.includes(night.evidence.table) && !markdown.includes('{{TABLE}}'));
});

test('invented figures, links, predictions, raw markup and missing sources are caught', () => {
  const bad = (change, pattern) => { const d = good(); change(d); assert(checkDraft(d, night.evidence).some((p) => pattern.test(p)), String(pattern)); };
  bad((d) => { d.body += ' That is $97 less.'; }, /not in the evidence: \$97/);
  bad((d) => { d.body += ' See [this](/blog/other).'; }, /link not supplied/);
  bad((d) => { d.body += ' Prices will fall next week.'; }, /prediction/);
  bad((d) => { d.body += ' We checked it.'; }, /first person/);
  bad((d) => { d.body += ' Tickets from $110.'; }, /from \$/);
  bad((d) => { d.body += '\n\n<script>x</script>'; }, /only paragraphs/);
  bad((d) => { d.body += '\n\n| Night | Price |'; }, /TABLE/);
  bad((d) => { d.body = d.body.replace('Vivid Seats', 'one site'); d.description = d.description.replace('Vivid Seats', 'one site'); }, /name the site/);
  bad((d) => { d.title = 'Which night costs least?'; }, /artist/);
  bad((d) => { delete d.summary; }, /missing summary/);
  bad((d) => { d.body += `\n\n${'A later night suits most people here. '.repeat(50)}`; }, /words without the table; cut it to 300/);
  bad((d) => { d.body += `\n\n${'It was $110 then. '.repeat(14)}`; }, /17 prices and percentages outside the table/);
  assert(checkDraft({ ...good(), body: good().body.replace('for a fixed date', 'in the US') }, night.evidence).every((p) => !/first person/.test(p)), 'the country is not "us"');
});

test('one rewrite is allowed, then the article is rejected and kept for reading', async () => {
  const weak = { ...passing(), scores: { ...full, interpretation: 3 }, issues: ['say what it means'], cut: ['A dull line.'] };
  const once = scripted(good(), weak, good(), passing());
  const fixed = await generateArticle({ evidence: night.evidence, documents: [], client: once, now });
  assert.equal(fixed.outcome, 'accepted');
  assert(once.calls[2].payload.editor_said.includes('Cut: A dull line.') && once.calls[2].payload.editor_said.includes('say what it means'));
  const twice = await generateArticle({ evidence: night.evidence, documents: [], client: scripted(good(), weak, good(), weak), now });
  assert.equal(twice.outcome, 'rejected');
  assert(twice.markdown && twice.attempts.length === 2);
  // A pass with changes to make is rewritten once, and the better version kept.
  const noted = { ...passing(), issues: ['name the exception'] };
  const polished = await generateArticle({ evidence: night.evidence, documents: [], client: scripted(good(), noted, { ...good(), summary: 'Better.' }, passing()), now });
  assert(polished.outcome === 'accepted' && polished.markdown.includes('Better.'));
  const kept = await generateArticle({ evidence: night.evidence, documents: [], client: scripted(good(), noted, { ...good(), summary: 'Worse.' }, weak), now });
  assert(kept.outcome === 'accepted' && !kept.markdown.includes('Worse.'));
  const wrong = { ...passing(), hard_fails: ['wrong_or_unsupported_fact'] };
  assert.equal((await generateArticle({ evidence: night.evidence, documents: [], client: scripted(good(), noted, good(), wrong), now })).outcome, 'rejected');
  // A draft that fails a mechanical check is not sent for a paid review.
  const cheap = scripted({ ...good(), body: `${good().body} We like it.` }, good(), passing());
  assert.equal((await generateArticle({ evidence: night.evidence, documents: [], client: cheap, now })).outcome, 'accepted');
  assert.equal(cheap.calls.length, 3);
  // A banned phrase does not use up the rewrite the review asked for.
  const phrase = () => ({ ...good(), body: `${good().body} It went from $300 to $110.` });
  const slip = scripted(good(), weak, phrase(), good(), passing());
  assert.equal((await generateArticle({ evidence: night.evidence, documents: [], client: slip, now })).outcome, 'accepted');
  assert.equal(slip.calls.length, 5);
  assert.equal((await generateArticle({ evidence: night.evidence, documents: [], client: scripted(phrase(), phrase()), now })).outcome, 'rejected');
  // Rewriting cannot fix a topic with nothing in it.
  const empty = scripted(good(), { ...passing(), hard_fails: ['nothing_new_to_say'] });
  assert.equal((await generateArticle({ evidence: night.evidence, documents: [], client: empty, now })).outcome, 'rejected');
  assert.equal(empty.calls.length, 2);
  const refused = await generateArticle({ evidence: night.evidence, documents: [], client: scripted({ reject: 'too thin' }), now });
  assert.deepEqual([refused.outcome, refused.stage, refused.problems[0]], ['rejected', 'writer', 'too thin']);
  const cut = await generateArticle({ evidence: night.evidence, documents: [], client: scripted(good(), weak, new Error('estimated cost budget exceeded')), now });
  assert(cut.outcome === 'rejected' && cut.markdown && cut.problems.some((p) => p.includes('budget')));
});

// ---- The run ----

const base = { source, history, now, recheck: async () => [] };
const never = () => { throw new Error('a model was called'); };

test('preview is free and reads prices only when a topic needs them', async () => {
  let reads = 0;
  const topics = parseTopics('which-night:run-act, cheapest-city:run-act');
  const report = await draftRun({ ...base, mode: 'preview', topics, client: never, history: async (slug) => { reads += 1; return history(slug); } });
  assert.deepEqual(report.decisions.map((d) => d.go), [true, false]);
  assert.equal(reads, 1);
  assert.match(summarise(report), /REFUSE `cheapest-city:run-act`/);
  await draftRun({ ...base, mode: 'preview', topics: parseTopics('cheapest-city:run-act'), client: never, history: never });
  const broken = await draftRun({ ...base, mode: 'preview', topics: parseTopics('which-night:run-act,wait-or-buy:wait-act'), client: never, history: async (slug) => { if (slug === 'run-act') throw new Error('timed out'); return history(slug); } });
  assert.deepEqual(broken.decisions.map((d) => d.go), [false, true]);
  assert.match(broken.decisions[0].reason, /could not be read \(timed out\)/);
  // An unnamed run asks two questions of each artist: a failed read is not repeated,
  // and after three failures the database is treated as down.
  const tried = [];
  const copies = ['a', 'b', 'c', 'd', 'e'].map((n) => `run-act-${n}`);
  const source = { ...base.source, artists: copies.map((slug) => ({ ...base.source.artists.find((x) => x.slug === 'run-act'), slug })),
    events: copies.flatMap((slug) => base.source.events.filter((e) => e.artist_slug === 'run-act').map((e) => ({ ...e, id: `${slug}-${e.id}`, artist_slug: slug }))) };
  const down = await draftRun({ ...base, source, mode: 'preview', interest: new Map(copies.map((slug) => [slug, 5])), client: never, history: async (slug) => { tried.push(slug); throw new Error('timed out'); } });
  assert.deepEqual(tried, copies.slice(0, 3));
  assert.equal(down.decisions.length, 10);
  assert.ok(down.decisions.every((d) => !d.go));
  assert.throws(() => parseTopics('fun-facts:run-act'), /question:artist/);
  assert.throws(() => parseTopics('which-night:run-act;rm'), /question:artist/);
  assert.throws(() => parseTopics('which-night:a,which-night:b,which-night:c,which-night:d,which-night:e'), /up to 4/);
});

test('a trial spends nothing on a refused topic and touches no branch or PR', async () => {
  await assert.rejects(draftRun({ ...base, mode: 'trial', client: never }), /named topics/);
  let models = 0;
  const report = await draftRun({ ...base, mode: 'trial', topics: parseTopics('which-night:run-act,cheapest-city:run-act'),
    client: () => { models += 1; return scripted(good(), passing()); }, gh: never, publish: never, compile: never });
  assert.equal(models, 1);
  assert.deepEqual(report.drafts.map((d) => [d.topic, d.outcome, d.costUsd]), [['which-night:run-act', 'accepted', 0.1]]);
});

test('a night that moved is left out and the comparison is worked out again', async () => {
  const gone = nights[4].id; // the lowest-priced night
  const seen = [];
  const report = await draftRun({ ...base, mode: 'trial', topics: parseTopics('which-night:run-act'), recheck: async () => [{ id: gone, fields: ['localDate'] }],
    client: () => { const c = scripted({ reject: 'stop here' }); seen.push(c); return c; } });
  assert(!report.drafts[0].evidence.shows.some((s) => s.id === gone));
  assert.match(report.drafts[0].evidence.findings[0], /\$115/);
  assert.equal(seen[0].calls[0].payload.evidence.shows, undefined);
  const all = await draftRun({ ...base, mode: 'trial', topics: parseTopics('which-night:run-act'), recheck: async (shows) => shows.map(({ id }) => ({ id, fields: ['notFound'] })), client: never });
  assert.equal(all.drafts[0].outcome, 'refused');
});

test('shows brought in by a removal are checked too', async () => {
  const other = [40, 42, 47, 49, 54, 56].map((days, n) => show('run-act', 'Run Act', 20 + n, days, 'Denver', 'Peak Hall'));
  const rows = [...nightRows, ...other.flatMap((e, i) => [row(e, iso(now), 100 + i * 30), row(e, iso(now - 30 * DAY), 100 + i * 30)])];
  const checked = [];
  const report = await draftRun({ ...base, source: { ...source, events: [...source.events, ...other] }, history: async () => rows, mode: 'trial', topics: parseTopics('which-night:run-act'),
    recheck: async (shows) => { checked.push(...shows.map((s) => s.id)); return shows.filter((s) => s.city === 'Boston').slice(0, 3).map(({ id }) => ({ id, fields: ['localDate'] })); }, client: () => scripted({ reject: 'stop here' }) });
  assert(report.drafts[0].evidence.shows.every((s) => s.city === 'Denver' && checked.includes(s.id)));
});

test('a live run opens one draft PR for an accepted article and respects the caps', async () => {
  const live = (prs, client, topics = []) => {
    const calls = [];
    const gh = async (method, url) => { calls.push(`${method} ${url}`); if (url.startsWith('/pulls?')) return prs; if (url.startsWith('/git/ref/')) throw Object.assign(new Error('none'), { status: 404 }); return {}; };
    return draftRun({ ...base, mode: 'live', topics, interest: new Map([['run-act', 9], ['wait-act', 4]]), gh, snapshot: 'abc', client,
      compile: async ({ markdown }) => { assert.match(markdown, /^status: draft$/m); return ['checked']; }, publish: async ({ body }) => { calls.push(body); return { html_url: 'https://example.com/pr' }; } })
      .then((report) => ({ report, calls }));
  };
  const one = await live([], () => scripted(good(), passing()));
  assert.equal(one.report.drafts.filter((d) => d.pr).length, 1);
  assert(one.calls.some((c) => c.includes('Editorial score: 92') || c.includes('never merged automatically')));
  assert.equal(one.report.drafts.filter((d) => d.outcome === 'skipped').length, 1, 'one automatic article a week');
  const recent = [{ head: { ref: 'automation/blog-draft-x' }, state: 'closed', created_at: new Date(now - DAY).toISOString() }];
  assert((await live(recent, never)).report.drafts.every((d) => d.outcome === 'skipped'));
  const rejected = await live([], () => scripted({ reject: 'thin' }), parseTopics('which-night:run-act'));
  assert(!rejected.report.drafts[0].pr && rejected.calls.every((c) => !c.includes('ttc-blog-draft')));
  const again = [{ head: { ref: 'automation/blog-draft-y' }, state: 'closed', created_at: '2026-01-01T00:00:00Z', body: prBody({ topic: 'which-night:run-act', evidence: night.evidence, article: { score: 90, review: passing() }, usage: [], tests: [] }) }];
  assert.match((await live(again, never, parseTopics('which-night:run-act'))).report.drafts[0].problems[0], /already has a PR/);
});

test('a kept branch stops an automatic retry; a named topic takes the next number', async () => {
  const taken = new Set(['automation/blog-draft-x']);
  const gh = async (method, url, body) => { if (method === 'POST') { taken.add(body.ref.replace('refs/heads/', '')); return {}; }
    if (!taken.has(url.replace('/git/ref/heads/', ''))) throw Object.assign(new Error('none'), { status: 404 }); return {}; };
  assert.equal(await reserveTopic(gh, { slug: 'x', baseSha: 'a' }), null);
  assert.equal(await reserveTopic(gh, { slug: 'x', baseSha: 'a', retries: true }), 'automation/blog-draft-x-2');
  await assert.rejects(reserveTopic(async () => { throw Object.assign(new Error('down'), { status: 500 }); }, { slug: 'x', baseSha: 'a' }), /down/);
});

test('the PR list is read to the end and API errors stop the run', async () => {
  const pages = [Array.from({ length: 100 }, () => ({ head: { ref: 'other' } })), [{ head: { ref: 'automation/blog-draft-z' } }]];
  assert.equal((await listEditorialPrs(async () => pages.shift())).length, 1);
  await assert.rejects(listEditorialPrs(async () => ({ message: 'no' })), /invalid PR list/);
});

// ---- Ticketmaster and the model API ----

test('the date recheck compares identity, date, place and status', async () => {
  const e = nights[0];
  const remote = () => ({ id: e.ticketmaster_discovery_event_id, url: e.source_url, dates: { start: { localDate: iso(now + 40 * DAY) }, status: { code: 'onsale' }, timezone: e.timezone },
    _embedded: { attractions: [{ name: 'Run Act' }], venues: [{ name: 'Harbour Hall', city: { name: 'Boston' } }] } });
  const check = (data, status = 200) => changedShows([{ id: e.id }], source, { apiKey: 'k', now, pauseMs: 0, fetchImpl: async () => ({ ok: status === 200, status, json: async () => data }) });
  assert.deepEqual(await check(remote()), []);
  for (const [field, change] of [['localDate', (d) => { d.dates.start.localDate = '2027-01-01'; }], ['status', (d) => { d.dates.status.code = 'cancelled'; }], ['venue', (d) => { d._embedded.venues[0].name = 'Other'; }],
    ['city', (d) => { d._embedded.venues[0].city.name = 'Other'; }], ['artist', (d) => { d._embedded.attractions = []; }], ['sourceUrl', (d) => { d.url = 'https://wrong.example/'; }]]) {
    const data = remote(); change(data);
    assert((await check(data))[0].fields.includes(field), field);
  }
  assert.deepEqual((await check(null, 404))[0].fields, ['notFound']);
  await assert.rejects(check(null, 429), /no retries/);
  await assert.rejects(changedShows([{ id: e.id }], source, { now }), /TICKETMASTER_API_KEY/);
  await assert.rejects(changedShows([{ id: e.id }], source, { apiKey: 'secret', now, pauseMs: 0, fetchImpl: async () => { throw new Error('secret'); } }), (error) => !error.message.includes('secret'));
  const wrapped = remote(); wrapped.url = `https://ticketmaster.evyy.net/c/1/2/3?u=${encodeURIComponent(e.source_url)}`;
  assert.deepEqual(await check(wrapped), [], 'a tracking redirect around the same page is the same page');
  assert(remoteMismatches({ discoveryId: 'x', date: '2027-02-02' }, {}, now).includes('venueCount'));
});

test('model requests are bounded, counted and never retried', async () => {
  assert.throws(() => anthropicClient({}), /ANTHROPIC_API_KEY/);
  let calls = 0;
  const reply = (extra = {}) => ({ ok: true, json: async () => ({ stop_reason: 'end_turn', usage: { input_tokens: 100, output_tokens: 50 }, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"ok":true}' }], ...extra }) });
  const client = anthropicClient({ apiKey: 'mock-key', fetchImpl: async (url, options) => {
    calls += 1;
    assert.equal(url, 'https://api.anthropic.com/v1/messages'); assert.equal(options.redirect, 'error');
    const body = JSON.parse(options.body);
    assert.equal(body.model, MODEL); assert.deepEqual(body.output_config, { effort: EFFORT }); assert.equal(body.tools, undefined);
    return reply();
  } });
  for (const limit of [OUTPUT_LIMITS.draft, OUTPUT_LIMITS.review, OUTPUT_LIMITS.draft, OUTPUT_LIMITS.draft, OUTPUT_LIMITS.review]) await client.request('system', { text: 'x'.repeat(15000) }, limit);
  assert(client.usage.reduce((n, u) => n + u.reservedUsd, 0) < MAX_ESTIMATED_USD, 'a normal article with its rewrite fits the reservation');
  await assert.rejects(client.request('s', {}, 100), /call limit/);
  assert.equal(calls, MAX_CALLS);
  assert.equal(spentUsd(client.usage), 0.01);
  await assert.rejects(anthropicClient({ apiKey: 'k', fetchImpl: never }).request('s', { text: 'x'.repeat(60000) }, 100), /bounded input/);
  for (const status of [401, 429, 500]) {
    let tries = 0;
    const failing = anthropicClient({ apiKey: 'mock-secret', fetchImpl: async () => { tries += 1; return { ok: false, status, json: async () => ({ error: { type: 't', message: 'sk-ant-mock' } }) }; } });
    await assert.rejects(failing.request('s', {}, 100), (e) => e.message.includes('no retry') && !/mock-secret|sk-ant/.test(e.message));
    assert.equal(tries, 1); assert.equal(spentUsd(failing.usage), 0);
  }
  for (const [extra, pattern] of [[{ stop_reason: 'max_tokens' }, /incomplete/], [{ stop_reason: 'refusal' }, /declined/], [{ usage: {} }, /usage/], [{ content: [{ type: 'text', text: 'not json' }] }, /malformed/]]) {
    await assert.rejects(anthropicClient({ apiKey: 'k', fetchImpl: async () => reply(extra) }).request('s', {}, 100), pattern);
  }
});

test('existing articles sent for comparison stay inside the input limit', () => {
  const documents = Array.from({ length: 12 }, (_, i) => ({ path: `/blog/${i}`, title: `${i}`, body: 'word '.repeat(4000) }));
  assert(JSON.stringify(boundedOverlap(documents)).length < 40000);
});

test('the workflow runs only trusted main, is off by default and cannot merge', async () => {
  const text = await fs.readFile(path.join(root, '.github/workflows/blog-draft.yml'), 'utf8');
  const workflow = parseYaml(text);
  assert.deepEqual(Object.keys(workflow.on), ['workflow_dispatch', 'workflow_run']);
  assert.equal(workflow.on.workflow_dispatch.inputs.mode.default, 'preview');
  assert.deepEqual(workflow.on.workflow_dispatch.inputs.mode.options, ['preview', 'trial', 'live']);
  assert.match(workflow.jobs.draft.if, /BLOG_DRAFT_ENABLED == 'true'/);
  assert.equal(workflow.jobs.draft.steps[0].with.ref, 'main');
  assert.deepEqual(workflow.permissions, { contents: 'read' });
  assert.doesNotMatch(await fs.readFile(path.join(root, 'scripts/draft-blog-article.mjs'), 'utf8') + text, /\/merge\b|auto_merge|gh pr merge/);
});
