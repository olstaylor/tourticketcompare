#!/usr/bin/env node
import assert from 'node:assert/strict';
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// Missing configuration is an error after opt-in, never a silent fallback to
// the credential that recreates approval-required pull_request runs.
export function validateIdentity(env) {
  const flag = env.AUTOMATION_APP_ENABLED || '';
  if (!['', 'false', 'true'].includes(flag)) throw new Error('AUTOMATION_APP_ENABLED must be true, false, or empty');
  if (flag !== 'true') return false;
  if (!env.AUTOMATION_APP_CLIENT_ID || !env.AUTOMATION_APP_PRIVATE_KEY) {
    throw new Error('Enabled automation App requires its client ID and private key');
  }
  if (env.GITHUB_SERVER_URL !== 'https://github.com' || env.GITHUB_REPOSITORY !== 'olstaylor/tourticketcompare') {
    throw new Error('Automation App is restricted to olstaylor/tourticketcompare on github.com');
  }
  if (!['schedule', 'workflow_dispatch', 'push', 'workflow_run'].includes(env.GITHUB_EVENT_NAME)) {
    throw new Error('Automation App may only run in the existing trusted publishing triggers');
  }
  return true;
}

export function configureIdentity(env, { git, mask, output }) {
  const enabled = validateIdentity(env);
  const token = enabled ? env.AUTOMATION_APP_TOKEN : env.EXISTING_GITHUB_TOKEN;
  if (!token || /[\r\n]/.test(token)) throw new Error('Publishing token is missing or malformed');
  mask(token);
  if (enabled) {
    const encoded = Buffer.from(`x-access-token:${token}`).toString('base64');
    mask(encoded);
    const auth = `AUTHORIZATION: basic ${encoded}`;
    // Replace checkout's local GITHUB_TOKEN header so branch updates and PR
    // creation use the same App. No credential enters the remote URL or tree.
    git(['config', '--local', '--replace-all', 'http.https://github.com/.extraheader', auth]);
  }
  output(token);
  return enabled ? 'app' : 'github-token';
}

function selfTest() {
  const base = { AUTOMATION_APP_ENABLED: 'true', AUTOMATION_APP_CLIENT_ID: 'test-client', AUTOMATION_APP_PRIVATE_KEY: 'test-key', AUTOMATION_APP_TOKEN: 'test-app', EXISTING_GITHUB_TOKEN: 'test-existing', GITHUB_SERVER_URL: 'https://github.com', GITHUB_REPOSITORY: 'olstaylor/tourticketcompare', GITHUB_EVENT_NAME: 'schedule' };
  const calls = [];
  const deps = { git: args => calls.push(['git', args]), mask: value => calls.push(['mask', value]), output: value => calls.push(['output', value]) };
  assert.equal(configureIdentity(base, deps), 'app');
  // The blog drafter's own workflow_run (main only, after Weekly blog opportunities) is a trusted trigger.
  assert.equal(configureIdentity({ ...base, GITHUB_EVENT_NAME: 'workflow_run' }, deps), 'app');
  calls.length = 0;
  configureIdentity(base, deps);
  assert.equal(calls.at(-1)[1], 'test-app');
  const header = calls.find(c => c[0] === 'git')[1].at(-1);
  assert.equal(Buffer.from(header.split(' ').at(-1), 'base64').toString(), 'x-access-token:test-app');
  assert(calls.findIndex(c => c[0] === 'mask' && c[1] === header.split(' ').at(-1)) < calls.findIndex(c => c[0] === 'git'));
  calls.length = 0;
  assert.equal(configureIdentity({ ...base, AUTOMATION_APP_ENABLED: '' }, deps), 'github-token');
  assert(!calls.some(c => c[0] === 'git'));
  assert.equal(calls.at(-1)[1], 'test-existing');
  for (const change of [
    { AUTOMATION_APP_ENABLED: 'treu' }, { AUTOMATION_APP_CLIENT_ID: '' },
    { AUTOMATION_APP_PRIVATE_KEY: '' }, { AUTOMATION_APP_TOKEN: '' },
    { AUTOMATION_APP_TOKEN: 'bad\noutput=true' }, { GITHUB_REPOSITORY: 'other/repo' },
    { GITHUB_SERVER_URL: 'https://example.test' }, { GITHUB_EVENT_NAME: 'pull_request' },
    { GITHUB_EVENT_NAME: 'pull_request_target' },
  ]) {
    calls.length = 0;
    assert.throws(() => configureIdentity({ ...base, ...change }, deps));
    assert.equal(calls.length, 0, 'invalid configuration must not mutate Git or emit a token');
  }
  calls.length = 0;
  assert.throws(() => configureIdentity(base, { ...deps, git: () => { throw new Error('git failed'); } }));
  assert(!calls.some(c => c[0] === 'output'), 'failed Git setup must stop API publication too');
  // Integration guard: every PR-producing step must consume the selected
  // credential and its Git pushes must occur after setup under the same gate.
  let publishers = 0;
  for (const file of readdirSync('.github/workflows').filter(f => f.endsWith('.yml'))) {
    const workflow = parse(readFileSync(`.github/workflows/${file}`, 'utf8'));
    for (const job of Object.values(workflow.jobs || {})) {
      const steps = job.steps || [];
      for (const [index, step] of steps.entries()) {
        if (!/node scripts\/(open-automation-pr|sync-tm-events-write-pr|run-work-queue-repair)\.mjs/.test(step.run || '')) continue;
        if (/run-work-queue-repair\.mjs --self-test/.test(step.run || '')) continue;
        // A preview call (no --write-pr) opens nothing; auto-promote uses it to stage dates.
        if (!/open-automation-pr|run-work-queue-repair|--write-pr/.test(step.run || '')) continue;
        publishers++;
        const identity = steps[index - 1];
        assert.equal(identity?.uses, './.github/actions/automation-identity', file);
        assert.equal(identity.if, step.if, `${file}: preserve the publisher gate`);
        assert.equal(step.env.GITHUB_TOKEN, '${{ steps.publishing-identity.outputs.token }}', file);
        // The token is minted immediately before publication, after queueing,
        // ingestion and in-job validation. A long job is safe only when its
        // publishing step has a shorter explicit cap within that lifetime.
        const publishingLimit = Number(step['timeout-minutes'] ?? job['timeout-minutes']);
        assert(Number.isFinite(publishingLimit) && publishingLimit > 0 && publishingLimit < 60,
          `${file}: publication after token minting must fit token lifetime`);
        // Matches the push however it is spelled: the literal `git push` and the
        // retrying wrapper that replaced it. Without the second alternative this
        // guard silently stopped guarding the moment the pushes moved into a script.
        assert(!steps.slice(0, index - 1).some(s => /git push|push-automation-branch/.test(s.run || '')), `${file}: push precedes identity`);
      }
    }
  }
  assert.equal(publishers, 15, 'all fifteen publishing jobs (incl. autopublish-health demotions, auto-promote, artist city reports, the tour league story, the price index story and the date labeller) must use the identity helper');
  // The identity action's preflight imports `yaml`: any job that uses it must
  // install dependencies first (the digest shipped without this and failed).
  for (const file of readdirSync('.github/workflows').filter(f => f.endsWith('.yml'))) {
    const workflow = parse(readFileSync(`.github/workflows/${file}`, 'utf8'));
    for (const job of Object.values(workflow.jobs || {})) {
      const steps = job.steps || [];
      const identityAt = steps.findIndex(s => s.uses === './.github/actions/automation-identity');
      if (identityAt === -1) continue;
      assert(steps.slice(0, identityAt).some(s => /\bnpm (ci|install)\b/.test(s.run || '')), `${file}: install dependencies before the identity action`);
    }
  }
  const action = parse(readFileSync('.github/actions/automation-identity/action.yml', 'utf8'));
  const mint = action.runs.steps.find(s => s.id === 'app');
  assert.equal(mint.with.repositories, '${{ github.event.repository.name }}');
  assert.equal(mint.with['skip-token-revoke'], undefined);
  // The token inherits the installation's permissions (App settings are the
  // boundary). No explicit list: GitHub's token API cannot scope Variables, and
  // any list omits it, which breaks the kill-switch read.
  assert.deepEqual(Object.keys(mint.with).filter(k => k.startsWith('permission-')), [], 'mint must not narrow permissions');
  console.log('Automation identity self-test passed');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--self-test')) selfTest();
  else if (process.argv.includes('--preflight')) validateIdentity(process.env);
  else {
    if (!process.env.GITHUB_OUTPUT) throw new Error('GITHUB_OUTPUT is required');
    const identity = configureIdentity(process.env, {
      git: args => execFileSync('git', args, { stdio: ['ignore', 'ignore', 'pipe'] }),
      mask: value => console.log(`::add-mask::${value}`),
      output: token => appendFileSync(process.env.GITHUB_OUTPUT, `token=${token}\n`),
    });
    console.log(`Publishing identity: ${identity}`);
  }
}
