// Backstop for the hourly price-snapshot workflows. GitHub drops scheduled
// ticks under load and never replays them (7, 9, 10-13 and 16 Nov 2026), so
// prices age past the stale gate. This Worker runs on a Cloudflare Cron
// Trigger, looks at when each writer workflow last started (any trigger), and
// dispatches it with apply=true only when it has gone quiet. It reads and
// dispatches workflows only; it writes no data itself and never touches D1,
// Impact, /api/out or any CTA.

export const REPO = "olstaylor/tourticketcompare";
export const REF = "main";
// The hourly cadence plus a 24h freshness constant leaves a lot of margin; 75
// minutes means a single missed hourly tick is covered before the next one.
export const STALE_AFTER_MINUTES = 75;

export const LANES = [
  { workflow: "vividseats-price-snapshots.yml", inputs: [{ apply: "true" }] },
  {
    workflow: "impact-marketplace-price-snapshots.yml",
    inputs: [
      { provider: "ticketnetwork", apply: "true" },
      { provider: "stubhub-international", apply: "true" },
    ],
  },
];

// Beyoncé watch. GitHub delivers beyonce-watch.yml's half-hourly schedule only
// every 4 to 7 hours, so the same question is asked here, where the cron fires
// on time. It dispatches existing lanes, which keep all their own gates:
//   no dates on the site, Ticketmaster lists some  -> new-shows lane for her
//   dates on the site, no SeatGeek / Vivid links   -> that link sync for her
// (the link syncs otherwise run once a day, in the evening).
export const SITE_EVENTS_URL = "https://tourticketcompare.com/data/events/beyonce.json";
// Must match data/provider-identities.json (the test checks it).
export const BEYONCE_ATTRACTION_ID = "K8vZ9175rX7";
export const LINK_LANES = [
  { workflow: "seatgeek-cta-sync.yml", field: "seatgeek_url" },
  { workflow: "vividseats-cta-sync.yml", field: "vividseats_url" },
];

async function dispatchOnce(workflow, inputs, quietMinutes, { token, fetchImpl, now }) {
  const base = `https://api.github.com/repos/${REPO}/actions/workflows/${workflow}`;
  const res = await fetchImpl(`${base}/runs?per_page=1&event=workflow_dispatch`, { headers: headers(token) });
  if (!res.ok) return { workflow, action: "error", detail: `list runs ${res.status}` };
  const last = (await res.json()).workflow_runs?.[0]?.created_at || null;
  if (!isStale(last, now, quietMinutes)) return { workflow, action: "stand-down", last };
  const r = await fetchImpl(`${base}/dispatches`, {
    method: "POST",
    headers: { ...headers(token), "Content-Type": "application/json" },
    body: JSON.stringify({ ref: REF, inputs }),
  });
  return { workflow, action: r.status === 204 ? "dispatched" : "error", status: r.status };
}

export async function watchBeyonce({ token, tmKey, fetchImpl = fetch, now = Date.now() }) {
  const site = await fetchImpl(SITE_EVENTS_URL, { headers: { "User-Agent": "ttc-price-snapshot-cron" } });
  if (!site.ok) return [{ watch: "beyonce", action: "error", detail: `site events ${site.status}` }];
  const upcoming = (await site.json()).filter((e) => Date.parse(e?.datetime_iso) > now);
  const opts = { token, fetchImpl, now };

  if (upcoming.length === 0) {
    if (!tmKey) return [{ watch: "beyonce", action: "skip", detail: "no TICKETMASTER_API_KEY" }];
    const url = new URL("https://app.ticketmaster.com/discovery/v2/events.json");
    url.search = new URLSearchParams({ apikey: tmKey, attractionId: BEYONCE_ATTRACTION_ID, size: "1" }).toString();
    const tm = await fetchImpl(url.toString());
    // Never log the URL: it carries the key.
    if (!tm.ok) return [{ watch: "beyonce", action: "error", detail: `ticketmaster ${tm.status}` }];
    const listed = (await tm.json()).page?.totalElements || 0;
    if (!listed) return [{ watch: "beyonce", action: "skip", listed }];
    const inputs = { artist: "beyonce", mode: "write-pr", auto_merge: "true" };
    return [await dispatchOnce("tm-new-shows-pr.yml", inputs, 6 * 60, opts)];
  }

  const results = [];
  for (const lane of LINK_LANES) {
    if (upcoming.some((e) => e?.[lane.field])) continue;
    const inputs = { artist: "beyonce", mode: "apply", auto_merge: "true" };
    results.push(await dispatchOnce(lane.workflow, inputs, 12 * 60, opts));
  }
  return results;
}

// Major-tour watch. GitHub delivers a half-hourly schedule hours apart, so the start comes
// from here. US tours are announced from about 14:00 UTC; nothing big lands overnight.
// The workflow itself decides whether there is anything to do.
export const MAJOR_TOUR_WORKFLOW = "major-tour-watch.yml";
export const MAJOR_TOUR_EVERY_MINUTES = 25;
export const inMajorTourHours = (now) => {
  const hour = new Date(now).getUTCHours();
  return hour >= 12 || hour < 2;
};

export async function startMajorTourWatch({ token, fetchImpl = fetch, now = Date.now() }) {
  if (!inMajorTourHours(now)) return { workflow: MAJOR_TOUR_WORKFLOW, action: "skip", detail: "outside hours" };
  return dispatchOnce(MAJOR_TOUR_WORKFLOW, {}, MAJOR_TOUR_EVERY_MINUTES, { token, fetchImpl, now });
}

export function isStale(lastRunIso, nowMs, staleAfterMinutes = STALE_AFTER_MINUTES) {
  if (!lastRunIso) return true;
  const t = Date.parse(lastRunIso);
  if (!Number.isFinite(t)) return true;
  return nowMs - t > staleAfterMinutes * 60 * 1000;
}

function headers(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "ttc-price-snapshot-cron",
  };
}

export async function checkLane(lane, { token, fetchImpl = fetch, now = Date.now() }) {
  const base = `https://api.github.com/repos/${REPO}/actions/workflows/${lane.workflow}`;
  const res = await fetchImpl(`${base}/runs?per_page=1&exclude_pull_requests=true`, { headers: headers(token) });
  if (!res.ok) return { workflow: lane.workflow, action: "error", detail: `list runs ${res.status}` };
  const body = await res.json();
  const last = body.workflow_runs?.[0]?.created_at || null;
  if (!isStale(last, now)) return { workflow: lane.workflow, action: "skip", last };
  const results = [];
  for (const inputs of lane.inputs) {
    const r = await fetchImpl(`${base}/dispatches`, {
      method: "POST",
      headers: { ...headers(token), "Content-Type": "application/json" },
      body: JSON.stringify({ ref: REF, inputs }),
    });
    results.push({ inputs, status: r.status });
  }
  const ok = results.every((r) => r.status === 204);
  return { workflow: lane.workflow, action: ok ? "dispatched" : "error", last, results };
}

export async function run(env, opts = {}) {
  if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN secret is not set");
  const out = [];
  for (const lane of LANES) out.push(await checkLane(lane, { token: env.GITHUB_TOKEN, ...opts }));
  try {
    out.push(await startMajorTourWatch({ token: env.GITHUB_TOKEN, ...opts }));
  } catch (error) {
    out.push({ watch: "major-tours", action: "error", detail: error?.name || "Error" });
  }
  try {
    out.push(...(await watchBeyonce({ token: env.GITHUB_TOKEN, tmKey: env.TICKETMASTER_API_KEY, ...opts })));
  } catch (error) {
    out.push({ watch: "beyonce", action: "error", detail: error?.name || "Error" });
  }
  console.log(JSON.stringify({ at: new Date().toISOString(), lanes: out }));
  if (out.some((l) => l.action === "error")) throw new Error(`dispatch failed: ${JSON.stringify(out)}`);
  return out;
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(run(env));
  },
  // Read-only status page so a tick can be seen without waiting for logs.
  async fetch() {
    return new Response("price-snapshot-cron: scheduled backstop, no public routes\n", { status: 200 });
  },
};
