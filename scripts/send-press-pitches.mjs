#!/usr/bin/env node
// Sends queued press pitches from the "TTC data desk" through Resend (owner approval 2026-12-08).
// DRY RUN BY DEFAULT: prints what would go and why anything is held. Sends only with --send and RESEND_API_KEY.
//
//   node scripts/send-press-pitches.mjs --queue q.json --dnc do-not-contact.md --suppress optouts.txt --log sent-log.jsonl [--send] [--max 1]
//
// Env for --send: RESEND_API_KEY, ALERT_EMAIL_FROM (address on a Resend-verified domain), ALERT_REPLY_TO (owner inbox), ALERT_POSTAL_ADDRESS (footer).
// Queue, lists and log stay in the project folder, not the repository (they hold journalists' addresses).
import { readFile, appendFile } from "node:fs/promises";
import { buildEmail, checkPitch, parseList } from "./lib/press-pitch-rules.mjs";

const args = { queue: "", dnc: "", suppress: "", log: "", max: "10", send: false };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 1) {
  const k = argv[i].replace(/^--/, "");
  if (k === "send") args.send = true;
  else if (k in args) args[k] = argv[++i] ?? "";
  else throw new Error(`Unknown option ${argv[i]}`);
}
if (!args.queue || !args.dnc || !args.log) throw new Error("--queue, --dnc and --log are required");
const read = async (f, d = "") => { try { return await readFile(f, "utf8"); } catch (e) { if (e.code === "ENOENT") return d; throw e; } };
const queue = JSON.parse(await read(args.queue, "[]"));
const dnc = parseList((await read(args.dnc)).split("\n").filter((l) => !/^(#|Never pitch|Also|If unsure)/.test(l)).join("\n"));
const suppressed = parseList(await read(args.suppress));
const log = (await read(args.log)).split("\n").filter(Boolean).map((l) => JSON.parse(l));
const { RESEND_API_KEY: key, ALERT_EMAIL_FROM: from, ALERT_REPLY_TO: replyTo, ALERT_POSTAL_ADDRESS: postalAddress } = process.env;
if (args.send && !(key && from && replyTo && postalAddress)) throw new Error("--send needs RESEND_API_KEY, ALERT_EMAIL_FROM, ALERT_REPLY_TO and ALERT_POSTAL_ADDRESS");

let sentNow = 0;
for (const item of queue) {
  const { ok, reasons } = checkPitch(item, { dnc, suppressed, log });
  if (!ok) { console.log(`HOLD  ${item.id}: ${reasons.join("; ")}`); continue; }
  if (sentNow >= Number(args.max)) { console.log(`WAIT  ${item.id}: --max ${args.max} reached`); continue; }
  if (!args.send) { console.log(`READY ${item.id} -> ${item.outlet} (dry run)`); continue; }
  const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(buildEmail(item, { from, replyTo, postalAddress })) });
  const body = await res.json().catch(() => ({}));
  const row = { at: new Date().toISOString(), id: item.id, kit: item.kit, email: item.email, outlet: item.outlet, status: res.ok ? "sent" : "failed", resendId: body.id || null, http: res.status };
  await appendFile(args.log, JSON.stringify(row) + "\n");
  log.push(row);
  console.log(`${row.status.toUpperCase()} ${item.id} (${res.status})`);
  if (res.ok) sentNow += 1;
}
