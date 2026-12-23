#!/usr/bin/env node
// Decide which article topics are worth writing, and draft the ones that are.
//
//   preview  free: says yes or no to each topic and why. No model call.
//   trial    paid: drafts and reviews named topics, saves them to the run's
//            report. No branch, no PR, nothing published.
//   live     paid: the same, and opens a draft PR for an accepted article.
//
// BLOG_DRAFT_TOPICS names topics as question:artist (which-night:john-mayer).
// With none named, preview and live consider every question for the artists
// whose shows visitors have clicked through to sellers for in the last 14 days. docs/BLOG.md, "AI article drafts".
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readSource, githubClient } from './propose-blog-ideas.mjs';
import { buildD1ReadArgs } from './lib/d1-read.mjs';
import { QUESTIONS, buyerInterestSql, considerTopic, interestByArtist, priceHistorySql } from './lib/article-questions.mjs';
import { MAX_RUN_USD, MAX_DRAFTS_PER_RUN, MAX_OPEN_DRAFTS, MAX_DRAFTS_PER_WEEK, WEEK_MS, PREFIX, anthropicClient, changedShows, draftMarker,
  generateArticle, listEditorialPrs, prBody, reserveTopic, spentUsd } from './lib/blog-drafting.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const REPOSITORY = 'olstaylor/tourticketcompare';
const MAX_NAMED_TOPICS = 4;
const MAX_ARTISTS_CONSIDERED = 25;
const MAX_FAILED_READS = 3;
// A draft has no route, so the content lane covers what it can change. The
// full suite runs on the PR itself.
export const CHECKS = ['npm run test:content', 'git diff --check'];
const run = (command, args) => execFileSync(command, args, { cwd: ROOT, stdio: 'inherit' });

export function parseTopics(text) {
  const topics = String(text || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (topics.length > MAX_NAMED_TOPICS) throw new Error(`BLOG_DRAFT_TOPICS takes up to ${MAX_NAMED_TOPICS} topics`);
  return topics.map((topic) => {
    const match = /^([a-z-]+):([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(topic);
    if (!match || !QUESTIONS[match[1]]) throw new Error(`"${topic}" is not question:artist (questions: ${Object.keys(QUESTIONS).join(', ')})`);
    return { question: match[1], artistSlug: match[2], named: true };
  });
}

// One retry: the read is free and the database sometimes times out.
async function readD1(sql, tries = 2) {
  try { return await readOnce(sql); }
  catch (error) {
    if (tries > 1) { await new Promise((resolve) => setTimeout(resolve, 5000)); return readD1(sql, tries - 1); }
    throw new Error(`database read failed: ${String(error.stderr || error.message).replace(/\s+/g, ' ').slice(0, 300)}`);
  }
}

async function readOnce(sql) {
  const { stdout } = await promisify(execFile)('npx', buildD1ReadArgs({ database: 'tourticketcompare-demand', remote: true, statements: [{ sql }] }),
    { cwd: ROOT, maxBuffer: 20 * 1024 * 1024, timeout: 90000 });
  const parsed = JSON.parse(stdout);
  if (!parsed?.[0]?.success || !Array.isArray(parsed[0].results)) throw new Error('the database read returned no result set');
  return parsed[0].results;
}

/**
 * The whole run, with every outside call passed in so tests need no network.
 */
export async function draftRun({ mode, source, topics = [], interest = new Map(), history, recheck, client, now = Date.now(), gh = null, snapshot = null, compile, publish, reset = async () => {} }) {
  if (!['preview', 'trial', 'live'].includes(mode)) throw new Error('mode must be preview, trial or live');
  if (mode === 'trial' && !topics.length) throw new Error('trial needs named topics');
  const named = topics.length > 0;
  const wanted = named ? topics : [...interest.keys()].slice(0, MAX_ARTISTS_CONSIDERED)
    .flatMap((artistSlug) => Object.keys(QUESTIONS).filter((q) => QUESTIONS[q].evidence).map((question) => ({ question, artistSlug })));

  // Free decisions first. Prices are read once per artist, and only when needed.
  // A failed read is remembered too, and three of them mean the database is down:
  // each can take minutes, so the rest are refused without waiting.
  const cache = new Map();
  let failedReads = 0;
  const read = (slug) => {
    if (!cache.has(slug)) {
      cache.set(slug, failedReads >= MAX_FAILED_READS
        ? Promise.reject(new Error(`${MAX_FAILED_READS} other artists already failed`))
        : Promise.resolve(history(slug)).catch((error) => { failedReads += 1; throw error; }));
    }
    return cache.get(slug);
  };
  const decisions = [];
  for (const topic of wanted) {
    const input = { ...topic, source, now, clickers: interest.get(topic.artistSlug) || 0 };
    let decision = considerTopic({ ...input, rows: [] });
    if (!decision.go && !decision.answeredBy && QUESTIONS[topic.question].evidence) {
      // One unreadable artist is refused, not a reason to stop the whole run.
      try { decision = considerTopic({ ...input, rows: await read(topic.artistSlug) }); }
      catch (error) { decision = { ...decision, reason: `the price history could not be read (${error.message})` }; }
    }
    decisions.push({ ...decision, input });
  }
  const report = { mode, decisions: decisions.map(({ topic, ask, go, reason }) => ({ topic, ask, go, ...(reason ? { reason } : {}) })), drafts: [], costUsd: 0 };
  if (mode === 'preview') return { ...report, evidence: decisions.filter((d) => d.go).map((d) => d.evidence) };

  const prs = mode === 'live' ? await listEditorialPrs(gh) : [];
  const own = prs.filter((p) => p.head?.ref?.startsWith(PREFIX));
  let slots = named ? topics.length : MAX_DRAFTS_PER_RUN;
  if (mode === 'live') {
    slots = Math.min(slots, MAX_OPEN_DRAFTS - own.filter((p) => p.state === 'open').length);
    if (!named) slots = Math.min(slots, MAX_DRAFTS_PER_WEEK - own.filter((p) => now - Date.parse(p.created_at || 0) < WEEK_MS).length);
  }
  const spent = () => report.drafts.reduce((sum, d) => sum + (d.costUsd || 0), 0);
  for (const decision of decisions.filter((d) => d.go)) {
    const { topic, input } = decision;
    if (slots <= 0) { report.drafts.push({ topic, outcome: 'skipped', problems: ['the draft limit is reached'] }); continue; }
    if (spent() >= MAX_RUN_USD) { report.drafts.push({ topic, outcome: 'skipped', problems: [`the run has spent its $${MAX_RUN_USD} budget`] }); continue; }
    if (prs.some((p) => draftMarker(p.body)?.topic === topic)) { report.drafts.push({ topic, outcome: 'skipped', problems: ['this topic already has a PR'] }); continue; }
    // A date that moved or was cancelled would make the comparison wrong, so it
    // is removed and the comparison is worked out again before anything is spent.
    // Removing dates can bring other shows in, so repeat until every show used
    // has passed.
    let { evidence } = decision;
    const checked = new Set();
    const changed = [];
    let refused = null;
    for (;;) {
      const unchecked = evidence.shows.filter((s) => !checked.has(s.id));
      if (!unchecked.length) break;
      const moved = await recheck(unchecked, source);
      for (const s of unchecked) checked.add(s.id);
      if (!moved.length) break;
      changed.push(...moved);
      const gone = new Set(changed.map((c) => c.id));
      const again = considerTopic({ ...input, source: { ...source, events: source.events.filter((e) => !gone.has(e.id)) }, rows: await read(input.artistSlug) });
      if (!again.go) { refused = again.reason; break; }
      evidence = again.evidence;
    }
    if (refused) { report.drafts.push({ topic, outcome: 'refused', problems: [`${changed.length} dates no longer match Ticketmaster; ${refused}`], changed }); continue; }
    const branch = mode === 'live' ? await reserveTopic(gh, { slug: evidence.slug, baseSha: snapshot, retries: named }) : null;
    if (mode === 'live' && !branch) { report.drafts.push({ topic, outcome: 'skipped', problems: ['an earlier paid draft of this topic was rejected'] }); continue; }
    slots -= 1;
    const model = client();
    const entry = { topic, slug: evidence.slug, evidence, ...(changed.length ? { changed } : {}) };
    try {
      const article = await generateArticle({ evidence, documents: source.documents, client: model, now });
      Object.assign(entry, article);
      if (mode === 'live' && article.outcome === 'accepted') {
        const tests = await compile({ slug: evidence.slug, markdown: article.markdown });
        entry.pr = (await publish({ branch, evidence, body: prBody({ topic, evidence, article, usage: model.usage, tests }) })).html_url;
      }
    } catch (error) {
      Object.assign(entry, { outcome: 'failed', problems: [error.message] });
    } finally {
      entry.costUsd = spentUsd(model.usage);
      entry.usage = model.usage;
      report.drafts.push(entry);
      if (mode === 'live') await reset();
    }
  }
  report.costUsd = Math.round(spent() * 100) / 100;
  return report;
}

export function summarise(report) {
  const lines = [`## Article drafting: ${report.mode}`, '', '### Decisions made before any spend'];
  for (const d of report.decisions) lines.push(`- ${d.go ? 'WRITE' : 'REFUSE'} \`${d.topic}\`: ${d.ask}${d.reason ? ` ${d.reason[0].toUpperCase()}${d.reason.slice(1)}.` : ''}`);
  if (report.mode !== 'preview') {
    lines.push('', '### Drafts');
    if (!report.drafts.length) lines.push('- None: no topic passed.');
    for (const d of report.drafts) lines.push(`- \`${d.topic}\`: ${d.outcome}${d.score != null ? `, ${d.score} of 100` : ''}${d.costUsd != null ? `, $${d.costUsd.toFixed(2)}` : ''}${d.pr ? `, ${d.pr}` : ''}${d.problems?.length ? `. ${d.problems.join('; ')}` : ''}`);
    lines.push('', `Estimated API cost: $${report.costUsd.toFixed(2)}`);
  }
  return `${lines.join('\n')}\n`;
}

async function main() {
  const mode = process.env.BLOG_DRAFT_MODE || 'preview';
  const topics = parseTopics(process.env.BLOG_DRAFT_TOPICS);
  if ((process.env.GITHUB_REPOSITORY || REPOSITORY) !== REPOSITORY) throw new Error('Drafting is restricted to the upstream repository');
  const snapshot = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const gh = mode === 'live' ? githubClient(REPOSITORY, process.env.GITHUB_TOKEN) : null;
  if (gh && (await gh('GET', '/commits/main')).sha !== snapshot) throw new Error('Live drafting must run on current main');
  const source = readSource(ROOT);
  const interest = interestByArtist(await readD1(buyerInterestSql(Date.now())), source.events);
  const reset = async () => {
    run('git', ['checkout', '-q', '--detach', snapshot]);
    run('git', ['reset', '-q', '--hard', snapshot]);
    run('git', ['clean', '-fdq', 'content/blog']);
  };
  const report = await draftRun({ mode, topics, interest, snapshot, gh, reset, source, history: (slug) => readD1(priceHistorySql(slug)),
    recheck: (shows, source) => changedShows(shows, source, { apiKey: process.env.TICKETMASTER_API_KEY }),
    client: () => anthropicClient({ apiKey: process.env.ANTHROPIC_API_KEY }),
    compile: async ({ slug, markdown }) => {
      await fs.writeFile(path.join(ROOT, `content/blog/${slug}.md`), markdown, { flag: 'wx' });
      run('npm', ['run', 'blog:build']);
      run('npm', ['run', 'content:provenance']);
      for (const check of CHECKS) { const [command, ...args] = check.split(' '); run(command, args); }
      run('.github/workflows/scripts/assert-diff-allowlist.sh', [`content/blog/${slug}.md`, 'public/data/blog-content.json', 'data/content-provenance.json']);
      return [...CHECKS.map((check) => `${check}: passed`), 'Exact changed-file allowlist: passed'];
    },
    publish: async ({ branch, evidence, body }) => {
      run('git', ['checkout', '-b', branch]);
      run('git', ['config', 'user.name', 'tourticketcompare-bot']);
      run('git', ['config', 'user.email', 'tourticketcompare-bot@users.noreply.github.com']);
      run('git', ['add', `content/blog/${evidence.slug}.md`, 'public/data/blog-content.json', 'data/content-provenance.json']);
      run('git', ['commit', '-m', `content: article draft, ${evidence.slug}`]);
      run('git', ['push', 'origin', `HEAD:refs/heads/${branch}`]);
      const pr = await gh('POST', '/pulls', { head: branch, base: 'main', draft: true, title: `Article draft: ${evidence.question}`, body });
      if (pr?.draft !== true || !pr.html_url) throw new Error('the PR was not confirmed as a draft; check GitHub before retrying');
      // GITHUB_TOKEN PRs do not start CI on their own.
      await gh('POST', '/actions/workflows/prelaunch-validation.yml/dispatches', { ref: branch, inputs: { ref: branch } });
      return pr;
    } });
  const reportDir = path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'ttc-blog-draft');
  await fs.mkdir(reportDir, { recursive: true });
  for (const d of report.drafts) if (d.markdown) await fs.writeFile(path.join(reportDir, `${d.outcome.toUpperCase()}-${d.slug}.md`), d.markdown);
  await fs.writeFile(path.join(reportDir, 'report.json'), JSON.stringify(report, null, 2));
  const summary = summarise(report);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
  // A refusal or a rejection is the process working. Only a broken run is red.
  if (report.drafts.some((d) => d.outcome === 'failed')) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
