#!/usr/bin/env node
// News-day kit: draft a "first 24 hours" price snapshot for one artist.
// Reads provider_pricing_history (read-only, same wrangler path as the other
// reports) and events.json. Writes nothing unless --out is given. Sends nothing.
//
//   node scripts/report-onsale-snapshot.mjs --artist u2 --since 2026-12-04T15:00:00Z [--on-sale "On sale 4 Dec 2026 (Ticketmaster)"] [--out file.md] [--rows rows.json] [--local]
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { buildD1ReadArgs } from "./lib/d1-read.mjs";
import { buildSnapshot, renderSnapshot, snapshotSql } from "./lib/onsale-snapshot.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = { artist: "", since: "", "on-sale": "", out: "", rows: "", local: false };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 1) {
  const k = argv[i].replace(/^--/, "");
  if (k === "local") args.local = true;
  else if (k in args) args[k] = argv[++i] ?? "";
  else throw new Error(`Unknown option ${argv[i]}`);
}
if (!args.artist || !args.since) throw new Error("--artist <slug> and --since <ISO time> are required");

let rows;
if (args.rows) rows = JSON.parse(await readFile(args.rows, "utf8"));
else {
  const execArgs = buildD1ReadArgs({ database: "tourticketcompare-demand", remote: !args.local, statements: [{ sql: snapshotSql(args.artist, args.since) }] });
  const { stdout } = await promisify(execFile)("npx", execArgs, { cwd: REPO_ROOT, maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  const parsed = JSON.parse(stdout);
  if (!Array.isArray(parsed) || !parsed[0]?.success) throw new Error("price history query failed");
  rows = parsed[0].results;
}
const events = JSON.parse(await readFile(path.join(REPO_ROOT, "public/data/events.json"), "utf8"));
const artists = JSON.parse(await readFile(path.join(REPO_ROOT, "public/data/artists.json"), "utf8"));
const list = Array.isArray(artists) ? artists : artists.artists;
const artist = list.find((a) => a.slug === args.artist);
if (!artist) throw new Error(`Unknown artist ${args.artist}`);
const eventList = Array.isArray(events) ? events : events.events;
const text = renderSnapshot({
  artistName: artist.name,
  onsaleLabel: args["on-sale"] || `Window starts at ${args.since}.`,
  generatedAt: new Date().toISOString(),
  snapshot: buildSnapshot(rows, eventList),
});
if (args.out) await writeFile(args.out, text); else process.stdout.write(text);
