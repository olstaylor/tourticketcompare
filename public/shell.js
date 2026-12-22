/* Small shared shell for server-authoritative routes. Artist boards and the
   currency converter load their own route modules; this file owns navigation
   and shared first-party analytics. */
(function () {
  "use strict";
  var navToggle = document.querySelector("[data-nav-toggle]");
  var navLinks = document.querySelector("[data-nav-links]");
  var skipLink = document.querySelector('a[href="#mainContent"]');
  var mainContent = document.getElementById("mainContent");
  var year = document.getElementById("currentYear");
  var compactYear = document.getElementById("ttc-year");
  var currentYear = String(new Date().getFullYear());
  if (year) year.textContent = currentYear;
  if (compactYear) compactYear.textContent = currentYear;

  // Keep the article in view on phones; the full section list remains a
  // native disclosure, including when JavaScript is unavailable.
  var readingContents = document.querySelector("[data-reading-contents]");
  if (readingContents && window.matchMedia("(max-width: 800px)").matches) readingContents.open = false;

  // Search on every page except home (home has its own search). The form
  // opens the home page search with the query filled in.
  if (window.location.pathname !== "/") {
    var makeSearch = function (cls, idSuffix) {
      var f = document.createElement("form");
      f.className = cls;
      f.action = "/";
      f.method = "get";
      f.setAttribute("role", "search");
      f.innerHTML = '<label class="sr-only" for="hd-q-' + idSuffix + '">Search artists, cities or venues</label>' +
        '<input id="hd-q-' + idSuffix + '" name="q" type="search" placeholder="Search artist, city or venue" autocomplete="off" enterkeyhint="search" maxlength="80">' +
        '<button type="submit" aria-label="Search">Search</button>';
      return f;
    };
    var slot = document.getElementById("ttc-hd-search");
    if (slot) slot.appendChild(makeSearch("ttc-search", "hd"));
    if (navLinks) navLinks.insertBefore(makeSearch("ttc-search ttc-search--menu", "menu"), navLinks.firstChild);
    // Phones: the search field lives inside the menu, so give search its own button
    // beside "Menu". It opens the menu and focuses that field (styled in ttc-shell.css).
    if (navToggle && navLinks) {
      var searchButton = document.createElement("button");
      searchButton.type = "button";
      searchButton.className = "ttc-hd__searchbtn";
      searchButton.setAttribute("aria-label", "Search artists, cities or venues");
      searchButton.setAttribute("aria-controls", "primaryNavigation");
      searchButton.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>';
      navToggle.parentNode.insertBefore(searchButton, navToggle);
      searchButton.addEventListener("click", function () {
        if (navToggle.getAttribute("aria-expanded") !== "true") navToggle.click();
        var field = document.getElementById("hd-q-menu");
        if (field) field.focus();
      });
    }
  }

  if (navLinks) {
    navLinks.querySelectorAll("a").forEach(function (item) {
      var href = item.getAttribute("href");
      if (window.location.pathname === href || window.location.pathname.startsWith(href + "/")) {
        item.setAttribute("aria-current", "page");
      }
    });
  }

  if (navToggle && navLinks) {
    var closedLabel = navToggle.textContent.trim() || "Menu";
    function setOpen(open) {
      navToggle.setAttribute("aria-expanded", String(open));
      navLinks.toggleAttribute("data-open", open);
      navToggle.textContent = open ? "Close" : closedLabel;
    }
    navToggle.addEventListener("click", function () { setOpen(navToggle.getAttribute("aria-expanded") !== "true"); });
    document.addEventListener("keydown", function (event) { if (event.key === "Escape") setOpen(false); });
  }

  // The skip link must move keyboard focus as well as the viewport. A main
  // landmark is not focusable by default in every browser, so make this one a
  // programmatic target and focus it when the native fragment link activates.
  if (skipLink && mainContent) {
    mainContent.setAttribute("tabindex", "-1");
    skipLink.addEventListener("click", function (event) {
      event.preventDefault();
      mainContent.focus();
    });
  }

  var path = window.location.pathname;
  var guideMatch = /^\/guides\/([a-z0-9-]+)$/.exec(path);
  var artistMatch = /^\/artists\/([a-z0-9-]+)(?:\/|$)/.exec(path);
  // An event page (/events/...) names its artist in the markup, not the path,
  // so its views count towards that artist like any artist page's.
  var pageArtist = document.querySelector("[data-page-artist]");
  var artistSlug = artistMatch
    ? artistMatch[1]
    : pageArtist ? String(pageArtist.getAttribute("data-page-artist") || "").trim() : "";
  var sessionKey = "ttc:funnel-session";
  var funnelSession = null;
  var entry = true;
  function captureSession() {
    var params = new URLSearchParams(window.location.search);
    var referrer = "";
    try {
      var referrerUrl = new URL(document.referrer || "");
      if (referrerUrl.hostname && referrerUrl.hostname !== window.location.hostname) referrer = referrerUrl.origin;
    } catch (error) {}
    return {
      landingPath: path,
      referrer: referrer,
      utmSource: String(params.get("utm_source") || "").trim().slice(0, 80),
      utmMedium: String(params.get("utm_medium") || "").trim().slice(0, 80),
      utmCampaign: String(params.get("utm_campaign") || "").trim().slice(0, 80)
    };
  }
  try {
    funnelSession = JSON.parse(sessionStorage.getItem(sessionKey) || "null");
    entry = !funnelSession || typeof funnelSession.landingPath !== "string";
    if (entry) {
      funnelSession = captureSession();
      sessionStorage.setItem(sessionKey, JSON.stringify(funnelSession));
    }
  } catch (error) {}
  if (!funnelSession) funnelSession = captureSession();

  function pageType() {
    var parts = path.split("/").filter(Boolean);
    if (!parts.length) return "home";
    if (parts[0] === "artists") {
      if (parts.length === 1) return "artists_index";
      if (parts[2] === "tickets") return "artist_city";
      if (parts[2] === "presale") return "artist_presale";
      return parts[2] === "ticket-prices" ? "artist_price_guide" : "artist";
    }
    if (parts[0] === "cities") return parts.length === 1 ? "cities_index" : "city";
    if (parts[0] === "venues") return parts.length === 1 ? "venues_index" : "venue";
    if (parts[0] === "guides") return parts.length === 1 ? "guides_index" : "guide";
    if (parts[0] === "events") return parts.length === 2 ? "event" : "other";
    if (parts[0] === "blog") {
      if (parts.length === 2 && parts[1] !== "tags") return "blog";
      return parts.length === 1 || (parts.length === 3 && parts[1] === "tags") ? "blog_index" : "other";
    }
    return "other";
  }

  // How a visit began, for the first page_view of a session only. Three coarse,
  // non-identifying labels and nothing else: the navigation type the browser
  // reports, whether the browser sent any referrer, and a bucketed history
  // length (1 = opened in a fresh tab or app, 2-3, 4+). No URL, host or id.
  function visitOrigin() {
    var origin = {};
    try {
      var nav = performance.getEntriesByType("navigation")[0];
      var type = nav && nav.type;
      if (type === "navigate" || type === "reload" || type === "back_forward" || type === "prerender") origin.visitNav = type;
    } catch (error) {}
    try {
      origin.visitRefEmpty = !document.referrer;
    } catch (error) {}
    try {
      var length = window.history.length;
      if (length >= 1) origin.visitHistory = length === 1 ? "1" : length <= 3 ? "2-3" : "4+";
    } catch (error) {}
    return origin;
  }

  // The labels are sent as their own small event, and only when the visitor has
  // accepted analytics. The first page_view fires before the cookie banner can
  // be answered, so it is left exactly as it was. The labels are read at page
  // load (a later read would see a longer history) and held until acceptance.
  var originKey = "ttc:visit-origin-sent";
  var pendingOrigin = entry ? visitOrigin() : null;
  function sendVisitOrigin() {
    if (!pendingOrigin || !window.ttcConsent || !window.ttcConsent.accepted()) return;
    var labels = pendingOrigin;
    pendingOrigin = null;
    try {
      if (sessionStorage.getItem(originKey)) return;
      sessionStorage.setItem(originKey, "1");
    } catch (error) {}
    send("visit_origin", Object.assign({ routeType: "server-rendered", pageType: pageType() }, labels));
  }
  if (typeof window.addEventListener === "function") window.addEventListener("ttc:consent-accepted", sendVisitOrigin);

  var ga4Events = ["artist_view", "provider_cta_view", "provider_click", "email_signup"];
  function mirrorToGa4(eventName, payload, metadata) {
    if (ga4Events.indexOf(eventName) === -1 || typeof window.gtag !== "function") return;
    try {
      var params = { page_type: pageType() };
      if (payload.artistSlug) params.artist_slug = payload.artistSlug;
      if (payload.provider) params.provider = payload.provider;
      if (metadata.ctaLocation) params.cta_location = metadata.ctaLocation;
      if (typeof metadata.isAffiliate === "boolean") params.is_affiliate = metadata.isAffiliate;
      if (metadata.lowestListed) params.lowest_listed = metadata.lowestListed;
      window.gtag("event", eventName === "provider_click" ? "outbound_click" : eventName, params);
    } catch (error) {}
  }

  function send(eventName, metadata) {
    if (!navigator.sendBeacon) return;
    try {
      var enriched = Object.assign({}, metadata || {});
      var payload = {
        eventName: eventName,
        sourcePath: path,
        landingPath: funnelSession.landingPath || path,
        artistSlug: String(enriched.artistSlug || artistSlug || ""),
        provider: String(enriched.provider || ""),
        tourSlug: String(enriched.tourSlug || ""),
        destinationHost: String(enriched.destinationHost || ""),
        linkId: String(enriched.linkId || ""),
        eventId: String(enriched.eventId || enriched.showId || ""),
        metadata: enriched
      };
      if (eventName === "page_view" && entry) {
        enriched.entry = true;
        if (funnelSession.referrer) payload.referrer = funnelSession.referrer;
        if (funnelSession.utmSource) enriched.utmSource = funnelSession.utmSource;
        if (funnelSession.utmMedium) enriched.utmMedium = funnelSession.utmMedium;
        if (funnelSession.utmCampaign) enriched.utmCampaign = funnelSession.utmCampaign;
        entry = false;
      }
      navigator.sendBeacon("/api/analytics", JSON.stringify(payload));
      mirrorToGa4(eventName, payload, enriched);
    } catch (error) {}
  }

  window.ttcAnalytics = Object.freeze({ send: send });
  var pageMetadata = { routeType: "server-rendered", pageType: pageType(), guideSlug: guideMatch ? guideMatch[1] : "", artistSlug: artistSlug };
  send("page_view", pageMetadata);
  if (artistSlug) send("artist_view", pageMetadata);
  sendVisitOrigin();

  function attachBrowserIntent(cta, event) {
    // Correlate only consented ordinary activations. Navigation remains native;
    // a missing token never prevents the existing checked redirect.
    if (!event.isTrusted || event.button !== 0 || !window.ttcConsent?.accepted?.() || !window.crypto?.getRandomValues) return null;
    const originalHref = cta.getAttribute("href");
    try {
      const url = new URL(originalHref, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== "/api/out") return null;
      const bytes = window.crypto.getRandomValues(new Uint8Array(16));
      const intentId = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
      url.searchParams.set("browserIntentId", intentId);
      // Visit source for the sale reconciliation: consented activations only.
      if (funnelSession) {
        if (funnelSession.referrer) url.searchParams.set("visitRef", String(funnelSession.referrer).slice(0, 200));
        if (funnelSession.utmSource) url.searchParams.set("visitUtmSource", funnelSession.utmSource);
        if (funnelSession.utmMedium) url.searchParams.set("visitUtmMedium", funnelSession.utmMedium);
        if (funnelSession.utmCampaign) url.searchParams.set("visitUtmCampaign", funnelSession.utmCampaign);
      }
      const activationHref = `${url.pathname}${url.search}${url.hash}`;
      cta.setAttribute("href", activationHref);
      // The browser's default click action consumes this URL before the timer.
      // Restore it so later unconsented/middle-click activations cannot reuse it.
      window.setTimeout(() => {
        if (cta.getAttribute("href") === activationHref) cta.setAttribute("href", originalHref);
      }, 0);
      return intentId;
    } catch (error) { return null; }
  }


  var recentClicks = new Set();
  var affiliateProviders = ["seatgeek", "vivid-seats", "ticketnetwork", "ticket-liquidator", "stubhub-international"];
  document.addEventListener("click", function (event) {
    var cta = event.target && event.target.closest ? event.target.closest("a[data-cta-provider]") : null;
    if (!cta) return;
    var provider = String(cta.dataset.ctaProvider || "").trim();
    var showId = String(cta.dataset.ctaShowId || "").trim();
    var location = String(cta.dataset.ctaLocation || "").trim();
    var key = provider + ":" + showId + ":" + location;
    if (!provider) return;
    // SeatGeek CTAs open the promo-code dialog (public/seatgeek-promo.js),
    // whose Continue link then makes the same /api/out navigation.
    var promo = window.ttcSeatGeekPromo;
    var showPromo = Boolean(promo && promo.shouldIntercept(cta, event));
    if (showPromo) event.preventDefault();
    if (recentClicks.has(key)) {
      if (showPromo) promo.open(cta, cta.getAttribute("href"));
      return;
    }
    recentClicks.add(key);
    window.setTimeout(function () { recentClicks.delete(key); }, 1000);
    // "Lowest listed" (see renderProviderCtaButtonHtml): recorded only when the
    // clicked date shows the badge, as "lowest" for the badged lane and
    // "other" for any other button on that date. Dates without a badge send
    // nothing, so the split compares like with like.
    var group = cta.closest(".provider-cta-group");
    var lowestListed = group && group.querySelector("a[data-cta-lowest]")
      ? (cta.hasAttribute("data-cta-lowest") ? "lowest" : "other")
      : undefined;
    var browserIntentId = attachBrowserIntent(cta, event);
    if (showPromo) promo.open(cta, cta.getAttribute("href"));
    send("provider_click", {
      browserIntentId: browserIntentId || undefined,
      provider: provider,
      artistSlug: String(cta.dataset.ctaArtist || "").trim(),
      showId: showId,
      eventId: showId,
      guideSlug: guideMatch ? guideMatch[1] : "",
      position: Number(cta.dataset.ctaPosition || 0) || undefined,
      orderArm: cta.dataset.ctaOrderArm || undefined,
      ctaLocation: location,
      priceSnapshot: cta.dataset.ctaPriceSnapshot === "present" ? "present" : "absent",
      lowestListed: lowestListed,
      isAffiliate: affiliateProviders.indexOf(provider) !== -1,
      linkId: showId ? showId + ":" + provider : String(cta.dataset.ctaLinkId || "").trim()
    });
  });

  var seenEvents = new Set();
  var providerViewSent = false;
  if (typeof window.IntersectionObserver === "function") {
    var dwellTimers = new Map();
    var observer = new IntersectionObserver(function (observations) {
      observations.forEach(function (observation) {
        var element = observation.target;
        if (!observation.isIntersecting || observation.intersectionRatio < 0.5) {
          if (dwellTimers.has(element)) window.clearTimeout(dwellTimers.get(element));
          dwellTimers.delete(element);
          return;
        }
        if (dwellTimers.has(element)) return;
        dwellTimers.set(element, window.setTimeout(function () {
          dwellTimers.delete(element);
          if (element.matches("a[data-cta-provider]")) {
            if (providerViewSent) {
              observer.unobserve(element);
              return;
            }
            providerViewSent = true;
            var ctas = Array.from(document.querySelectorAll("a[data-cta-provider]"));
            ctas.forEach(function (cta) { observer.unobserve(cta); });
            var providers = Array.from(new Set(ctas.map(function (cta) { return String(cta.dataset.ctaProvider || "").trim(); }).filter(Boolean))).sort();
            send("provider_cta_view", {
              artistSlug: String(element.dataset.ctaArtist || artistSlug),
              ctaLocation: String(element.dataset.ctaLocation || ""),
              ctaProviders: providers.join(","),
              ctaCount: ctas.length
            });
          } else {
            var eventId = String(element.dataset.eventId || "").trim();
            if (!eventId || seenEvents.has(eventId) || seenEvents.size >= 20) return;
            seenEvents.add(eventId);
            var cta = element.querySelector("a[data-cta-provider]");
            send("event_view", {
              eventId: eventId,
              artistSlug: String(cta && cta.dataset.ctaArtist || artistSlug),
              pageType: pageType()
            });
          }
          observer.unobserve(element);
        }, 1000));
      });
    }, { threshold: [0.5] });
    Array.from(document.querySelectorAll("[data-event-id]")).slice(0, 20).forEach(function (card) { observer.observe(card); });
    Array.from(document.querySelectorAll("a[data-cta-provider]")).forEach(function (cta) { observer.observe(cta); });
  }

  // "Selling soon" links on the pages with the most search impressions (GSC
  // 3-month Pages export, 2026-10-11), pointing at the top shows of the daily
  // priority list that start in the next two weeks. /api/selling-soon applies
  // every gate (functions/_selling-soon.js); this only places the links.
  // Plain internal links. Each carries the show's lowest fresh listed price
  // when the API has one (provider named, snapshot age, "not the final total"),
  // never an availability claim. The paths are a fixed cohort so the change
  // can be measured before and after.
  var SELLING_SOON_PATHS = [
    "/artists/lizzy-mcalpine",
    "/guides/seatgeek-vs-ticketmaster",
    "/guides/vivid-seats-vs-ticketmaster",
    "/guides/ticketmaster-vs-seatgeek-vs-vivid-seats",
    "/compare-concert-ticket-prices",
    "/blog/bruno-mars-falcon-stadium-base-access",
    "/",
    "/blog/olivia-rodrigo-unraveled-tour-ticket-types",
    "/blog/floor-or-seats-at-a-stadium-concert",
    "/blog/hilary-duff-lucky-me-tour-2027-on-sale"
  ];
  var SELLING_SOON_VISIBLE = 4;
  var SELLING_SOON_VISIBLE_HOME = 4;
  var sellingSoonPath = window.location.pathname.replace(/\/+$/, "") || "/";
  // Artist page: after its own dates. Homepage: under the hero. Guides, blog
  // posts and the compare hub: after the first panel (short answer, ticket
  // routes or hero), so the links sit in the first screens on mobile.
  var sellingSoonAnchor = SELLING_SOON_PATHS.indexOf(sellingSoonPath) === -1 ? null : (
    document.querySelector("#mainContent .artist-page > .show-board") ||
    // Homepage: after the "Next dates" panels, not under the hero. The box
    // arrives after an API call (~2-3 s on a slow phone); inserting it above
    // the fold pushed the panels down (measured CLS 0.30). Below the first
    // screen it moves nothing visible.
    document.querySelector("#ttc-main > .home-next-dates") ||
    document.querySelector("#ttc-main > .hero-panel") ||
    document.querySelector("#mainContent .content-page > section.nested-panel")
  );
  if (sellingSoonAnchor && window.fetch && !document.querySelector("[data-selling-soon]")) {
    // Skip the artist the page is already about.
    var pageArtists = Array.from(document.querySelectorAll("[data-blog-ticket-routes]")).map(function (node) {
      return String(node.dataset.blogTicketRoutes || "");
    });
    var artistMatch = /^\/artists\/([^/]+)/.exec(sellingSoonPath);
    if (artistMatch) pageArtists.push(artistMatch[1]);
    fetch("/api/selling-soon", { headers: { Accept: "application/json" } })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        var shows = (data && Array.isArray(data.shows) ? data.shows : []).filter(function (show) {
          return show && typeof show.href === "string" && show.href.indexOf("/artists/") === 0 && pageArtists.indexOf(show.artist_slug) === -1;
        }).slice(0, sellingSoonPath === "/" ? SELLING_SOON_VISIBLE_HOME : SELLING_SOON_VISIBLE);
        if (!shows.length) return;
        var section = document.createElement("section");
        section.className = "nested-panel selling-soon";
        section.setAttribute("data-selling-soon", "");
        section.setAttribute("aria-labelledby", "sellingSoonTitle");
        var heading = document.createElement("h2");
        heading.id = "sellingSoonTitle";
        heading.textContent = "Big shows in the next two weeks";
        var intro = document.createElement("p");
        intro.textContent = "Open one to compare ticket sites for that date.";
        var list = document.createElement("ul");
        list.className = "guide-link-list";
        shows.forEach(function (show, index) {
          var item = document.createElement("li");
          var link = document.createElement("a");
          link.className = "text-link";
          link.href = show.href;
          link.setAttribute("data-selling-soon-position", String(index + 1));
          link.textContent = show.artist_name + " tickets, " + (show.when ? show.when + " · " : "") + show.date;
          item.appendChild(link);
          var where = [show.venue, show.city].filter(Boolean).join(", ");
          if (where) item.appendChild(document.createTextNode(" · " + where));
          var low = show.lowest;
          var checked = low && Date.parse(low.checked_at);
          if (low && typeof low.amount === "number" && low.currency && low.provider && isFinite(checked)) {
            var minutes = Math.max(0, Math.round((Date.now() - checked) / 60000));
            var age = minutes < 60 ? "under an hour ago" : (minutes < 2880 ? (function (h) { return h + (h === 1 ? " hour ago" : " hours ago"); })(Math.round(minutes / 60)) : Math.round(minutes / 1440) + " days ago");
            var amount = low.currency + " " + (low.amount % 1 === 0 ? String(low.amount) : low.amount.toFixed(2));
            var note = document.createElement("span");
            note.className = "muted";
            note.style.display = "block";
            note.textContent = "Lowest listed: " + amount + " on " + low.provider +
              (low.before_fees ? " (price before fees)" : "") +
              (low.sites_priced > 1 ? " (of " + low.sites_priced + " sites priced)" : "") +
              " · checked " + age + (sellingSoonPath === "/" ? "" : " · not the final total");
            item.appendChild(note);
          }
          list.appendChild(item);
        });
        section.appendChild(heading);
        section.appendChild(intro);
        section.appendChild(list);
        sellingSoonAnchor.parentNode.insertBefore(section, sellingSoonAnchor.nextSibling);
      })
      .catch(function () {});
  }
  // "My shows" (public/my-shows.js): save buttons on artist-page show cards and
  // the /my-shows list. Loaded only where one of them exists.
  if (document.querySelector("[data-my-shows]") || (/^\/artists\//.test(window.location.pathname) && document.querySelector("article.show-card[data-event-id]"))) {
    var mine = document.createElement("script");
    mine.src = "/my-shows.js?v=20261214a";
    mine.defer = true;
    document.body.appendChild(mine);
  }
})();
