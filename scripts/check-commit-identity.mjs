#!/usr/bin/env node
// Fails a branch whose new commits would publish a personal email address. The
// repository is public, so commit authors, committers and co-author lines must
// be bot or GitHub no-reply addresses. BLOCKED_EMAILS (an Actions secret, comma
// separated) additionally blocks those addresses in commit messages and added
// file lines. It never prints an address: only the commit or file that failed.
//
//   node scripts/check-commit-identity.mjs [--base origin/main] [--head HEAD]
//   node scripts/check-commit-identity.mjs --self-test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const ALLOWED = [/^noreply@anthropic\.com$/, /^noreply@github\.com$/, /@users\.noreply\.github\.com$/, /^codex@openai\.com$/, /^noreply@openai\.com$/];

export const isAllowed = (email) => ALLOWED.some((re) => re.test(String(email).trim().toLowerCase()));

export function parseBlocked(value = "") {
  return String(value).split(/[,\s]+/).map((v) => v.trim().toLowerCase()).filter(Boolean);
}

export function commitProblems(commits, blocked = []) {
  const problems = [];
  for (const c of commits) {
    const short = c.sha.slice(0, 9);
    if (!isAllowed(c.author)) problems.push(`${short}: author address is not an approved no-reply address`);
    if (!isAllowed(c.committer)) problems.push(`${short}: committer address is not an approved no-reply address`);
    const coAuthors = [...c.message.matchAll(/^co-authored-by:.*<([^>]*)>/gim)].map((m) => m[1]);
    if (coAuthors.some((e) => !isAllowed(e))) problems.push(`${short}: a Co-authored-by line has an address that is not approved`);
    if (blocked.some((b) => c.message.toLowerCase().includes(b))) problems.push(`${short}: the commit message contains a blocked address`);
  }
  return problems;
}

// File names can carry an address in any letter case.
const redact = (text, blocked) => blocked.reduce(
  (s, b) => s.replace(new RegExp(b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "<blocked>"), text);

export function diffProblems(diff, blocked = []) {
  const files = new Set();
  let file = "(unknown file)";
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ ")) file = line.slice(4).replace(/^b\//, "");
    else if (line.startsWith("+") && blocked.some((b) => line.toLowerCase().includes(b))) files.add(file);
  }
  return [...files].map((f) => `${redact(f, blocked)}: an added line contains a blocked address`);
}

const git = (args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1024 * 1024 * 512 });

function main(argv) {
  const arg = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback);
  const base = arg("--base", "origin/main");
  const head = arg("--head", "HEAD");
  const blocked = parseBlocked(process.env.BLOCKED_EMAILS);
  const commits = git(["log", "--format=%H%x00%ae%x00%ce%x00%B%x01", `${base}..${head}`]).split("\x01")
    .map((r) => r.replace(/^\n/, "")).filter(Boolean)
    .map((r) => { const [sha, author, committer, message] = r.split("\x00"); return { sha, author, committer, message }; });
  const problems = commitProblems(commits, blocked);
  // Each commit's own additions, so a later deletion cannot hide an address
  // that would still be published in history.
  if (blocked.length) {
    for (const { sha } of commits) {
      const patch = git(["show", "--format=", "--no-color", "--no-ext-diff", "--diff-merges=first-parent", sha]);
      problems.push(...diffProblems(patch, blocked).map((p) => `${sha.slice(0, 9)} ${p}`));
    }
  }
  else console.log("BLOCKED_EMAILS is not set: file contents and commit messages were not searched.");
  if (problems.length) {
    console.error(`Personal email check failed:\n${problems.map((p) => `  ${p}`).join("\n")}\nSee CONTRIBUTING.md, "Commit email".`);
    return 1;
  }
  console.log(`Personal email check passed: ${commits.length} commit(s).`);
  return 0;
}

function selfTest() {
  const ok = { sha: "a".repeat(40), author: "1+x@users.noreply.github.com", committer: "noreply@github.com", message: "m\n\nCo-Authored-By: C <noreply@anthropic.com>" };
  assert.deepEqual(commitProblems([ok]), []);
  const bad = commitProblems([{ ...ok, author: "person@example.com", message: "Co-authored-by: P <p@example.com>" }]);
  assert.equal(bad.length, 2);
  assert.ok(!bad.join().includes("@example.com"), "addresses are never printed");
  const found = diffProblems("+++ b/a.md\n+mail person@example.com\n", parseBlocked("Person@Example.com"));
  assert.deepEqual(found, ["a.md: an added line contains a blocked address"]);
  assert.deepEqual(diffProblems("+++ b/a.md\n-person@example.com\n", ["person@example.com"]), []);
  assert.ok(!diffProblems("+++ b/Person@Example.com.txt\n+person@example.com\n", ["person@example.com"]).join().includes("Person@"), "file names are redacted");
  console.log("commit-identity self-test passed");
  return 0;
}

process.exit(process.argv.includes("--self-test") ? selfTest() : main(process.argv.slice(2)));
