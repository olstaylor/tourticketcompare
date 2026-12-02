import { fetchAllEvents } from "../_events-assets.js";
import { impactMarketplaceRuntimeConfig } from "../_impact-marketplace-config.js";

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function hasBinding(env, name) {
  return Boolean(env && Object.prototype.hasOwnProperty.call(env, name));
}

async function loadOperationalSummary(env) {
  const assets = env?.ASSETS;
  if (!assets || typeof assets.fetch !== "function") return { status: "unavailable" };
  try {
    const load = async (path) => {
      const response = await assets.fetch(new Request(`https://assets.local${path}`));
      if (!response.ok) throw new Error(`asset ${path} returned ${response.status}`);
      return response.json();
    };
    const [artists, events] = await Promise.all([
      load("/data/artists.json"),
      fetchAllEvents(assets).then((rows) => {
        if (rows === null) throw new Error("events could not be read from the shards or events.json");
        return rows;
      })
    ]);
    const rows = Array.isArray(events) ? events : [];
    const providerFields = {
      seatgeek: ["seatgeek_url", "seatgeek"],
      vividseats: ["vividseats_url", "vivid-seats"],
      ticketnetwork: ["ticketnetwork_url", "ticketnetwork"],
      ticketliquidator: ["ticketliquidator_url", "ticket-liquidator"],
      stubhub_international: ["stubhub_international_url", "stubhub-international"]
    };
    const providerEventUrlCoverage = Object.fromEntries(Object.entries(providerFields).map(([provider, [field, provenanceKey]]) => [
      provider,
      rows.filter((event) => Boolean(event?.[field] || event?.provider_links?.[provenanceKey]?.url)).length
    ]));
    return {
      status: "ok",
      artists: Array.isArray(artists) ? artists.length : 0,
      events: rows.length,
      needsRecheck: rows.filter((event) => event?.verification_status === "needs_recheck").length,
      providerEventUrlCoverage
    };
  } catch {
    return { status: "unavailable" };
  }
}

export async function onRequestGet({ env }) {
  const ticketNetwork = impactMarketplaceRuntimeConfig(env, "ticketnetwork");
  const ticketLiquidator = impactMarketplaceRuntimeConfig(env, "ticket-liquidator");
  const stubHubInternational = impactMarketplaceRuntimeConfig(env, "stubhub-international");
  const operational = await loadOperationalSummary(env);
  return json({
    ok: true,
    service: "tourticketcompare",
    runtime: "cloudflare-pages-functions",
    status: "ok",
    timestamp: new Date().toISOString(),
    operational,
    config: {
      mockMode: env?.MOCK_MODE === "true",
      allowMockPrices: env?.ALLOW_MOCK_PRICES === "true",
      clickTrackingEnabled: env?.CLICK_TRACKING_ENABLED === "true",
      seatGeekPriceDisplayEnabled: env?.SEATGEEK_PRICE_DISPLAY_ENABLED === "true",
      vividSeatsPriceDisplayEnabled: env?.VIVIDSEATS_PRICE_DISPLAY_ENABLED === "true",
      ticketNetworkPublicEnabled: ticketNetwork.publicEnabled,
      ticketNetworkPriceDisplayEnabled: ticketNetwork.priceDisplayEnabled,
      ticketLiquidatorPublicEnabled: ticketLiquidator.publicEnabled,
      ticketLiquidatorPriceDisplayEnabled: ticketLiquidator.priceDisplayEnabled,
      stubHubInternationalPublicEnabled: stubHubInternational.publicEnabled,
      stubHubInternationalPriceDisplayEnabled: stubHubInternational.priceDisplayEnabled,
      ticketmasterDiscoveryPriceChecksEnabled: env?.TICKETMASTER_DISCOVERY_PRICE_CHECKS_ENABLED === "true"
    },
    bindings: {
      demandDb: hasBinding(env, "DEMAND_DB"),
      impactSeatGeekAccountSid: hasBinding(env, "IMPACT_SEATGEEK_ACCOUNT_SID"),
      impactSeatGeekAuthToken: hasBinding(env, "IMPACT_SEATGEEK_AUTH_TOKEN"),
      impactSeatGeekProgramId: hasBinding(env, "IMPACT_SEATGEEK_PROGRAM_ID"),
      impactVividSeatsAccountSid: hasBinding(env, "IMPACT_VIVIDSEATS_ACCOUNT_SID"),
      impactVividSeatsAuthToken: hasBinding(env, "IMPACT_VIVIDSEATS_AUTH_TOKEN"),
      impactVividSeatsCampaignId: hasBinding(env, "IMPACT_VIVIDSEATS_CAMPAIGN_ID"),
      impactVividSeatsProgramId: hasBinding(env, "IMPACT_VIVIDSEATS_PROGRAM_ID"),
      impactVividSeatsBaseTrackingUrl: hasBinding(env, "IMPACT_VIVIDSEATS_BASE_TRACKING_URL"),
      impactTicketNetworkConfigured: ticketNetwork.trackingConfigured,
      impactTicketLiquidatorConfigured: ticketLiquidator.trackingConfigured,
      impactStubHubInternationalConfigured: stubHubInternational.trackingConfigured,
      seatGeekClientId: hasBinding(env, "SEATGEEK_CLIENT_ID"),
      seatGeekClientSecret: hasBinding(env, "SEATGEEK_CLIENT_SECRET"),
      // Presence only, never the value. Gates /api/debug-seatgeek and every
      // /api/impact/* diagnostic; when false those routes all return 404.
      // Deliberately not hasBinding(): that reports a declared-but-empty
      // variable as present, whereas the gate treats empty as unset and denies
      // everything. This flag is what an operator checks to confirm the gate is
      // live, so it has to agree with the gate rather than with the key's
      // existence.
      debugApiToken: String(env?.DEBUG_API_TOKEN || "").trim().length > 0,
      retiredTicketmasterImpactCredentialsIgnored: Boolean(
        hasBinding(env, "IMPACT_ACCOUNT_SID") || hasBinding(env, "IMPACT_AUTH_TOKEN")
      )
    }
  });
}
