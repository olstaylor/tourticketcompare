// _middleware.js is the active entry point for all HTML routes on Cloudflare Pages.
// It intercepts every request before named route shims (artists.js, guides.js, etc.)
// can be invoked, so those shims are never reached in production.
// The named shims exist solely as a Cloudflare Pages routing fallback: if this
// middleware were ever removed, Pages would still dispatch each route to the correct
// handler via the shim rather than returning a 404. Do not edit the shims expecting
// a production effect while this file is present.
import { onRequest as renderRouteHtml } from "./[[path]].js";
import { CANONICAL_HOST, isAdminHost, isAdminPath, isLocalOrigin } from "./_route-metadata.js";

const STATIC_ASSET_PATHS = new Set([
  "/app.js",
  "/styles.css",
  "/favicon.svg",
  "/robots.txt",
  "/_routes.json",
  // The content editor. It has no file extension, so without this entry it
  // would be routed to [[path]].js and 404. context.next() dispatches it to
  // functions/admin.js, which sets its own Content-Security-Policy.
  "/admin"
]);

function normalizePath(pathname) {
  if (pathname !== "/" && pathname.endsWith("/")) return pathname.replace(/\/+$/, "");
  return pathname || "/";
}

// Chrome 76+ always sends Sec-Fetch-Site. A request that claims such a Chrome,
// sends none, and carries no same-site Referer is automation faking the
// user-agent (about 150 forged redirects a day from one Chrome/151 Windows
// identity, 2026-10-28 to 2026-10-30). Search crawlers, webviews, other
// browsers and anything with a same-site Referer are never refused here.
function headerlessDesktopChrome(request) {
  const headers = request.headers;
  if (headers.get("Sec-Fetch-Site")) return false;
  const ua = headers.get("User-Agent") || "";
  const major = Number((/\bChrome\/(\d+)\./.exec(ua) || [])[1]);
  if (!(major >= 76)) return false;
  if (/bot|crawl|spider|slurp|inspectiontool|lighthouse|facebookexternalhit|; wv\)|\bwv\b|FBAN|FBAV|Instagram|Line\/|MicroMessenger/i.test(ua)) return false;
  return !/^https?:\/\/(www\.)?tourticketcompare\.com(\/|$)/i.test(headers.get("Referer") || "");
}

// A real person's tap that reaches /api/out with Sec-Fetch-Site "none" or
// "same-site" (seen on iPhone Safari: new-tab opens, restored tabs, and the
// request re-sent after a Cloudflare browser check) while the Referer is one of
// our own pages. A Referer that is itself an /api/out address is the forged
// pattern the receipt gate already refuses, so it does not count. "cross-site"
// is never allowed: a page on another origin cannot have one of our pages as
// its Referer.
function ownPageNavigation(request) {
  const fetchSite = (request.headers.get("Sec-Fetch-Site") || "").trim().toLowerCase();
  if (fetchSite !== "none" && fetchSite !== "same-site") return false;
  try {
    const referer = new URL(request.headers.get("Referer") || "");
    const ours = referer.protocol === "https:" && (referer.hostname === "tourticketcompare.com" || referer.hostname === "www.tourticketcompare.com");
    return ours && !/^\/api\/out(?:\/|$)/i.test(referer.pathname);
  } catch (error) {
    return false;
  }
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathname = normalizePath(url.pathname);

  // ---------------------------------------------------------------------
  // Editor origin isolation. The content editor keeps a GitHub token in
  // localStorage, which is shared across an entire origin, so it must not
  // share one with the public site and its third-party tags. See ADMIN_HOST
  // in _route-metadata.js.
  // ---------------------------------------------------------------------
  const onAdminHost = isAdminHost(url.hostname);
  const adminAllowed = onAdminHost || isLocalOrigin(url.origin);

  if (onAdminHost) {
    // Nothing but the editor is served here, so no public page — and therefore
    // no analytics or tag-manager script — ever runs on this origin.
    if (pathname === "/robots.txt") {
      return new Response("User-agent: *\nDisallow: /\n", {
        headers: { "Content-Type": "text/plain; charset=UTF-8", "Cache-Control": "public, max-age=3600" }
      });
    }
    if (!isAdminPath(pathname)) {
      const apex = new URL(url);
      apex.hostname = CANONICAL_HOST;
      return Response.redirect(apex.toString(), 301);
    }
  } else if (isAdminPath(pathname)) {
    // The editor is not reachable from the public site's origin at all.
    return new Response("Not found.\n", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=UTF-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow"
      }
    });
  }

  // Ticket redirects are served only on the real site. Cloudflare WAF rules
  // cover the custom domain but not *.pages.dev, so a crawler that forges
  // /api/out requests there reached the redirect and every ticket site counted
  // the clicks (2026-10-23: about 100 receipts an hour kept arriving after the
  // WAF rule on tourticketcompare.com began returning 403). Visitors never use
  // a pages.dev address for this: every button on the site is a same-origin
  // link on the canonical host. Previews still render pages; only the redirect
  // is withheld.
  if (pathname === "/api/out" && /\.pages\.dev$/i.test(url.hostname)) {
    return new Response("Not found.\n", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=UTF-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow"
      }
    });
  }

  // A browser following one of our buttons always sends Sec-Fetch-Site:
  // same-origin. A request that names any other origin (the crawler sends
  // "none" with no Referer) is not a click on our page, so it is refused here
  // however it reached the site, without relying on a WAF rule or a hostname.
  // Browsers too old to send the header are unaffected: only a header that is
  // present and not same-origin is refused.
  if (pathname === "/api/out") {
    const fetchSite = context.request.headers.get("Sec-Fetch-Site");
    if ((fetchSite && fetchSite.trim().toLowerCase() !== "same-origin" && !ownPageNavigation(context.request)) || headerlessDesktopChrome(context.request)) {
      return new Response("Forbidden.\n", {
        status: 403,
        headers: {
          "Content-Type": "text/plain; charset=UTF-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow"
        }
      });
    }
  }

  // /admin/ must normalize before the pass-through below, which matches on the
  // normalized path and would otherwise hand "/admin/" to asset serving as-is
  // and 404. Scoped to this one route so no /api/ path changes behaviour.
  if (adminAllowed && pathname === "/admin" && url.pathname !== "/admin") {
    const canonicalAdmin = new URL(url);
    canonicalAdmin.pathname = "/admin";
    return Response.redirect(canonicalAdmin.toString(), 301);
  }

  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/data/") ||
    STATIC_ASSET_PATHS.has(pathname) ||
    /\.[a-z0-9]+$/i.test(pathname)
  ) {
    return context.next();
  }

  // Keep one crawlable URL per HTML route. The renderer normalizes the path
  // used for routing and metadata, but without this redirect both slash and
  // non-slash forms can still return 200 responses. Preserve the query string
  // for legitimate search/filter links while avoiding redirects for the root.
  if (url.pathname !== "/" && url.pathname.endsWith("/")) {
    const canonicalUrl = new URL(url);
    canonicalUrl.pathname = pathname;
    return Response.redirect(canonicalUrl.toString(), 301);
  }

  return renderRouteHtml(context);
}
