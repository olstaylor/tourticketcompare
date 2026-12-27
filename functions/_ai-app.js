// @ts-check
// The read-only lookup AI assistants call (ChatGPT, Claude, Gemini), as a small
// Model Context Protocol (MCP) server. Pure parts only: the protocol, the tool
// and the wording of its answer. Loading and prices come from the caller
// (functions/api/mcp.js), which reuses the artist page's own price gate.
//
// Rules this keeps, deliberately:
//   * Only the sellers in AI_APP_SELLERS. SeatGeek's API terms bar giving its
//     materials to AI applications; Ticket Liquidator has no price feed;
//     Ticketmaster is a plain link source with no price here.
//   * Links go to Tour Ticket Compare pages only. Never /api/out or a seller URL.
//   * Sellers are listed alphabetically. No seller, date or city is ever named
//     cheapest, and nothing is estimated or filled in.

import { metroCity, normalizeCountry } from "./_cities.js";
import { STUBHUB_BEFORE_FEES, STUBHUB_FEE_TEST, STUBHUB_SLUG, vividNonUsBasis } from "./_price-wording.js";

const ORIGIN = "https://tourticketcompare.com";

export const AI_APP_SELLERS = Object.freeze(["stubhub-international", "ticketnetwork", "vivid-seats"]);
export const AI_APP_MAX_DATES = 10;
export const AI_APP_TOOL = "get_tour_ticket_prices";
const PROTOCOL_VERSIONS = Object.freeze(["2025-11-25", "2025-06-18", "2025-03-26"]);
// ?app= on the server address each assistant is given, so visits can be counted.
const APPS = new Set(["chatgpt", "claude", "gemini"]);

const TOOL = {
  name: AI_APP_TOOL,
  title: "Tour ticket listed prices",
  description: `Upcoming concert dates for an artist listed on Tour Ticket Compare, with each ticket site's recorded starting price for each date, when it was checked, and a link to the date on Tour Ticket Compare. Up to ${AI_APP_MAX_DATES} dates per call; give a city to narrow. Prices are cached starting prices, not checkout totals.`,
  inputSchema: {
    type: "object",
    properties: {
      artist: { type: "string", maxLength: 80, description: "Artist or band name, for example \"Olivia Rodrigo\"." },
      city: { type: "string", maxLength: 80, description: "Optional city, for example \"Chicago\"." }
    },
    required: ["artist"],
    additionalProperties: false
  },
  annotations: { title: "Tour ticket listed prices", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
};

/**
 * The listed artist a name or slug refers to, or null. Exact matches only, so
 * one act is never answered with another's prices.
 * @param {{slug:string,name:string}[]} artists @param {string} asked
 */
export function findListedArtist(artists, asked) {
  const key = (value) => fold(value).replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const wanted = key(asked);
  if (!wanted) return null;
  return artists.find((artist) => key(artist.slug) === wanted) || artists.find((artist) => key(artist.name) === wanted) || null;
}

/** @param {unknown} value */
const fold = (value) => String(value || "").normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

/**
 * Does a show sit in the city asked for, by its own name or its metro's?
 * @param {{city?:string,country?:string}} show @param {string} city
 */
export function showInCity(show, city) {
  const wanted = fold(city);
  return Boolean(wanted) && (fold(show.city) === wanted || fold(metroCity(show.city || "", normalizeCountry(show.country || ""))) === wanted);
}

/** @param {string} iso @param {string} timeZone */
function localDate(iso, timeZone) {
  const date = new Date(iso);
  for (const zone of [timeZone, "UTC"]) {
    try {
      return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: zone || "UTC" }).format(date);
    } catch { /* unknown zone: fall back to UTC */ }
  }
  return "";
}

/** @param {string} provider @param {string} country */
function feeNote(provider, country) {
  if (provider === STUBHUB_SLUG && STUBHUB_FEE_TEST) return STUBHUB_BEFORE_FEES;
  if (provider === "vivid-seats" && vividNonUsBasis(country)) return "in USD; fees and checkout currency not confirmed";
  return "check the total at checkout";
}

/**
 * Build the answer for one tour.
 * @param {{ artist:{slug:string,name:string}, totalDates:number, matchedDates:number, cities:string[], rows:any[], shows:any[] }} data
 * @param {{ city: string, app: string }} query
 */
export function buildAnswer(data, { city, app }) {
  const shows = new Map(data.shows.map((show) => [show.id, show]));
  const source = APPS.has(app) ? app : "ai_app";
  const page = `${ORIGIN}/artists/${encodeURIComponent(data.artist.slug)}?utm_source=${source}&utm_medium=ai_app`;
  const dates = data.rows.map((row) => {
    const show = shows.get(row.showId) || {};
    const prices = row.lanes
      .filter((lane) => AI_APP_SELLERS.includes(lane.provider))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((lane) => ({ seller: lane.name, price: lane.price, currency: lane.currency, checkedAt: lane.fetchedAt, note: feeNote(lane.provider, show.country) }));
    return {
      date: localDate(row.datetimeISO, row.timezone),
      city: show.city || "",
      country: show.country || "",
      venue: show.venue || row.venue || "",
      prices,
      ...(prices.length ? {} : { priceStatus: row.checked ? "No listed price yet." : "Prices could not be read just now." }),
      link: show.anchor ? `${page}#${show.anchor}` : page
    };
  });
  return {
    artist: data.artist.name,
    ...(city ? { city } : {}),
    upcomingDates: data.totalDates,
    ...(!data.totalDates ? { message: `No upcoming ${data.artist.name} date is listed.` } : {}),
    ...(city && data.totalDates && !data.matchedDates ? { message: `No upcoming ${data.artist.name} date is listed in ${city}.`, citiesWithDates: data.cities } : {}),
    ...(data.matchedDates > AI_APP_MAX_DATES ? { message: `Showing ${dates.length} of ${data.matchedDates} dates${city ? ` in ${city}. The rest are on the artist page.` : ". Ask with a city to narrow."}`, citiesWithDates: data.cities } : {}),
    dates,
    allDates: page,
    about: "Recorded starting prices from each ticket site, cached and subject to change. Seats, quantities and fees differ, so they are not like-for-like totals. Tour Ticket Compare is independent and may earn commission if you buy through links on its pages."
  };
}

/** @param {unknown} id @param {unknown} result */
const ok = (id, result) => ({ jsonrpc: "2.0", id, result });
/** @param {unknown} id @param {number} code @param {string} message */
const fail = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });
/** @param {string} text */
const toolError = (text) => ({ content: [{ type: "text", text }], isError: true });

/**
 * Answer one JSON-RPC message. Returns null for a notification.
 * @param {any} message
 * @param {{ app: string, load: (artist: string, city: string) => Promise<any> }} context
 */
export async function handleMessage(message, { app, load }) {
  if (!message || typeof message !== "object" || Array.isArray(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return fail(null, -32600, "Invalid request.");
  }
  const { id, method, params } = message;
  if (id === undefined) return null;
  if (method === "initialize") {
    const asked = params?.protocolVersion;
    return ok(id, {
      protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
      capabilities: { tools: {} },
      serverInfo: { name: "tour-ticket-compare", title: "Tour Ticket Compare", version: "0.1.0" }
    });
  }
  if (method === "ping") return ok(id, {});
  if (method === "tools/list") return ok(id, { tools: [TOOL] });
  if (method !== "tools/call") return fail(id, -32601, "Method not found.");
  if (params?.name !== AI_APP_TOOL) return fail(id, -32602, "Unknown tool.");
  const artist = String(params?.arguments?.artist || "").trim().slice(0, 80);
  const city = String(params?.arguments?.city || "").replace(/[^\p{L}\p{M}\p{N} .,'-]/gu, "").trim().slice(0, 80);
  try {
    const data = await load(artist, city);
    if (!data) return ok(id, toolError(`That artist is not listed. See ${ORIGIN}/artists`));
    const answer = buildAnswer(data, { city, app });
    return ok(id, { content: [{ type: "text", text: JSON.stringify(answer) }], structuredContent: answer });
  } catch {
    return ok(id, toolError(`Prices are temporarily unavailable. See ${ORIGIN}/artists`));
  }
}
