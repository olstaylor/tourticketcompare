// A per-activation correlation token, never a visitor identity or destination.
// Do not trim or truncate: malformed values must stay unjoined.
export function normalizeBrowserIntentId(value) {
  return typeof value === "string" && /^[a-f0-9]{32}$/.test(value) ? value : null;
}

export function browserIntentIdFromRequest(request) {
  return normalizeBrowserIntentId(new URL(request.url).searchParams.get("browserIntentId"));
}

// The visit's own source (external referrer origin and UTM tags), captured by
// the client at session entry and sent only alongside a valid consented intent
// token. Returned values are untrusted client input: callers must validate the
// referrer with externalReferrer() before storing anything.
export function visitSourceParamsFromRequest(request) {
  const params = new URL(request.url).searchParams;
  if (!normalizeBrowserIntentId(params.get("browserIntentId"))) return null;
  const utm = (name) => {
    const raw = String(params.get(name) || "").trim().slice(0, 80);
    return /^[A-Za-z0-9._\- ]{1,80}$/.test(raw) ? raw : null;
  };
  return {
    referrer: String(params.get("visitRef") || "").trim().slice(0, 200) || null,
    utmSource: utm("visitUtmSource"),
    utmMedium: utm("visitUtmMedium"),
    utmCampaign: utm("visitUtmCampaign")
  };
}
