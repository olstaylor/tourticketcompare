/* Homepage-only progressive enhancement. The server-rendered #ttc-main is the
   final visual DOM: this module never clears or replaces it and makes no
   catalogue request. Search starts with links already present in the HTML and
   loads the purpose-built lightweight event index only after LCP/idle or when
   a visitor searches. */
(function () {
  "use strict";

  // >>> homepage-proposition >>>
  const HOME_HEADLINE = "Find the cheapest concert tickets";
  const HOME_SUBCOPY = "Compare prices across tour dates, cities and ticket sellers.";
  const HOME_NOTE = "Listed prices where available. Fees differ, so check the total on the ticket site.";
  const HOME_PRIMARY_CTA_LABEL = "Compare a show";
  const HOME_PRIMARY_CTA_HREF = "/artists";
  const HOME_STEPS = [
    {
      title: "1. Find a show",
      body: "Choose an artist and pick the date you want to go to.",
      ctaLabel: "Browse artists",
      href: "/artists"
    },
    {
      title: "2. Compare ticket prices",
      body: "See each ticket site's listed price for that same date.",
      ctaLabel: "Compare ticket prices",
      href: "/compare-concert-ticket-prices"
    },
    {
      title: "3. Check the total",
      body: "Open the ticket site to check the final total, the fees, and what is included.",
      ctaLabel: "Read the guide",
      href: "/guides/how-to-compare-concert-ticket-prices"
    }
  ];
  // <<< homepage-proposition <<<

  var proposition = Object.freeze({
    headline: HOME_HEADLINE,
    subcopy: HOME_SUBCOPY,
    note: HOME_NOTE,
    label: HOME_PRIMARY_CTA_LABEL,
    href: HOME_PRIMARY_CTA_HREF,
    steps: HOME_STEPS
  });
  var linkIndex = null;
  var eventIndexPromise = null;

  function fold(value) {
    return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function buildLinkIndex() {
    if (linkIndex) return linkIndex;
    var seen = new Set();
    linkIndex = Array.from(document.querySelectorAll("#ttc-main a[href]"))
      .map(function (link) {
        var href = String(link.getAttribute("href") || "");
        // Homepage artist rows carry a name and a facts line; index the name.
        var nameEl = link.querySelector(".home-artist__name");
        var label = String((nameEl || link).textContent || "").trim();
        if (!label || !/^\/(artists|guides|cities|venues)(?:\/|$)/.test(href)) return null;
        var key = href + "|" + label;
        if (seen.has(key)) return null;
        seen.add(key);
        return { href: href, label: label, search: fold(label + " " + href.replace(/[\/-]+/g, " ")) };
      })
      .filter(Boolean);
    return linkIndex;
  }

  function eventDate(record) {
    var iso = String(record.datetime_iso || record.dateTimeISO || "");
    var value = Date.parse(iso);
    if (!Number.isFinite(value)) return "";
    try {
      return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: String(record.timezone || "UTC")
      }).format(new Date(value));
    } catch (error) { return ""; }
  }

  // Search results are truncated to a fixed count after filtering, so whatever
  // order this array is in decides which matching dates a visitor is shown.
  // Left unsorted that was the order of events-index.json — a generated file
  // whose order is an artefact of how events.json happens to be arranged, not a
  // judgement about what is most useful. Soonest first is that judgement, and it
  // matches what public/app.js already does for the same records
  // (sortEventsForSearch). Past dates are filtered out above, so ascending time
  // is "upcoming, soonest first" with no further cases to handle.
  //
  // The id tiebreak matters: several artists commonly play the same night, and
  // without it those rows would fall back to file order and reintroduce exactly
  // the dependency this removes.
  function compareByDateThenId(a, b) {
    if (a.when !== b.when) return a.when - b.when;
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  }

  function loadEventIndex() {
    if (eventIndexPromise) return eventIndexPromise;
    eventIndexPromise = fetch("/data/events-index.json")
      .then(function (response) { return response.ok ? response.json() : []; })
      .then(function (records) {
        var now = Date.now();
        return (Array.isArray(records) ? records : []).map(function (record) {
          var slug = String(record.artist_slug || "").trim();
          var id = String(record.id || "").trim();
          var dateValue = Date.parse(String(record.datetime_iso || record.dateTimeISO || ""));
          if (!slug || !id || !Number.isFinite(dateValue) || dateValue < now || record.status === "cancelled") return null;
          var artist = String(record.artist_name || slug.replace(/-/g, " ")).trim();
          var place = [record.city, record.venue].map(function (value) { return String(value || "").trim(); }).filter(Boolean).join(" · ");
          var label = [artist, place, eventDate(record)].filter(Boolean).join(" — ");
          var search = [artist, record.event_name, record.tour_name, record.city, record.country, record.venue, eventDate(record)].join(" ");
          return {
            href: "/artists/" + encodeURIComponent(slug) + "#show-" + encodeURIComponent(id),
            label: label,
            search: fold(search),
            when: dateValue,
            id: id,
            slug: slug,
            artist: artist,
            city: String(record.city || "").trim(),
            country: normalizeCountry(record.country),
            venue: String(record.venue || "").trim()
          };
        }).filter(Boolean).sort(compareByDateThenId);
      })
      .catch(function () { return []; });
    return eventIndexPromise;
  }

  // Same slug rules as functions/_cities.js (citySlug) and functions/_venues.js
  // (venueSlug). Every city and venue with an upcoming date has a page; the
  // router 301s a suburb or aliased spelling to the page that carries it.
  function slugify(value) {
    return String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  }

  var COUNTRY_ALIASES = { us: "United States", usa: "United States", "united states of america": "United States", uk: "United Kingdom", "great britain": "United Kingdom" };

  function normalizeCountry(value) {
    var raw = String(value || "").trim();
    return COUNTRY_ALIASES[raw.toLowerCase()] || raw;
  }

  function datesLabel(count) {
    return count + (count === 1 ? " date" : " dates");
  }

  // One entry per artist, city and venue that has upcoming dates, so a search
  // for "london" or "madison square garden" offers that page first instead of
  // only a list of single dates. Built from the same records as the date rows.
  var hubIndex = null;

  function buildHubIndex(events) {
    if (hubIndex) return hubIndex;
    var hubs = new Map();
    function add(key, href, name, search) {
      var hub = hubs.get(key);
      if (!hub) {
        hub = { href: href, name: name, search: fold(search), count: 0 };
        hubs.set(key, hub);
      }
      hub.count += 1;
    }
    events.forEach(function (event) {
      add("a|" + event.slug, "/artists/" + encodeURIComponent(event.slug), event.artist, event.artist);
      if (event.city && event.country) {
        var city = slugify(event.city + " " + event.country);
        if (city) add("c|" + city, "/cities/" + city, "Concerts in " + event.city + ", " + event.country, event.city + " " + event.country);
      }
      if (event.venue && event.city) {
        var venue = slugify(event.venue + " " + event.city);
        if (venue) add("v|" + venue, "/venues/" + venue, event.venue + ", " + event.city, event.venue + " " + event.city);
      }
    });
    hubIndex = Array.from(hubs.values()).map(function (hub) {
      return { href: hub.href, label: hub.name + " · " + datesLabel(hub.count), search: hub.search, hub: true };
    });
    return hubIndex;
  }

  // Artist, city and venue pages first, then guides and other page links,
  // then single dates. A homepage link to a page the hubs already offer is
  // dropped so the same artist is not listed twice.
  function buildIndex() {
    return loadEventIndex().then(function (events) {
      var hubs = buildHubIndex(events);
      var hubHrefs = new Set(hubs.map(function (hub) { return hub.href; }));
      var links = buildLinkIndex().filter(function (entry) { return !hubHrefs.has(entry.href); });
      return hubs.concat(links, events);
    });
  }

  // Results render directly under the search field, and the section stays
  // hidden until there is a query, so an idle homepage carries no empty
  // "results" block between the search and the artist list.
  var searchSeq = 0;

  var SEARCH_FILLER = new Set(["ticket", "tickets", "tour", "tours", "concert", "concerts", "price", "prices", "cheap", "cheapest", "for", "the"]);

  function editDistance(a, b) {
    var prev = [];
    for (var j = 0; j <= b.length; j++) prev[j] = j;
    for (var i = 1; i <= a.length; i++) {
      var cur = [i];
      for (var k = 1; k <= b.length; k++) {
        cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  // Typo help for artist names only ("oliva rodrigo", "metalica"). One slip
  // is allowed up to seven letters, two beyond that; very short queries get
  // none, so nothing unrelated is suggested.
  function fuzzyArtists(index, phrase) {
    if (phrase.length < 4) return [];
    var limit = phrase.length >= 8 ? 2 : 1;
    return index
      .filter(function (entry) { return entry.hub && entry.href.indexOf("/artists/") === 0; })
      .map(function (entry) {
        var d = Math.min(editDistance(phrase, entry.search), editDistance(phrase, entry.search.slice(0, phrase.length)));
        return { entry: entry, d: d };
      })
      .filter(function (item) { return item.d <= limit; })
      .sort(function (a, b) { return a.d - b.d; })
      .slice(0, 3)
      .map(function (item) { return item.entry; });
  }

  async function renderResults(query) {
    var container = document.querySelector("#search-widget .search-results");
    if (!container) return;
    var section = document.getElementById("search-widget");
    var term = fold(query.trim());
    var seq = ++searchSeq;
    container.replaceChildren();
    if (!term) {
      section.hidden = true;
      return;
    }
    section.hidden = false;
    var loading = document.createElement("p");
    loading.className = "muted";
    loading.textContent = "Searching checked artists, shows, and guides…";
    container.appendChild(loading);
    // Every word must match somewhere, so "olivia rodrigo chicago" finds the
    // date even though the tour name sits between artist and city.
    var words = term.split(/\s+/).filter(Boolean);
    // "zach bryan tickets" should still find Zach Bryan: filler words are
    // dropped when something else is left to match.
    var keyWords = words.filter(function (word) { return !SEARCH_FILLER.has(word); });
    if (keyWords.length) words = keyWords;
    var phrase = words.join(" ");
    // At most six pages, so a broad word such as "united" still leaves room
    // for dates.
    var hubCount = 0;
    var matches = (await buildIndex()).filter(function (entry) {
      if (!words.every(function (word) { return entry.search.includes(word); })) return false;
      if (entry.hub && ++hubCount > 6) return false;
      return true;
    });
    // Names that start with what was typed come first, then whole-word
    // matches, then matches inside a word ("ab" lists ABBA before Sabaton).
    // The sort is stable, so the pages-then-guides-then-dates order holds.
    function rank(entry) {
      if (entry.search.startsWith(phrase)) return 0;
      var padded = " " + entry.search;
      return words.every(function (word) { return padded.includes(" " + word); }) ? 1 : 2;
    }
    matches = matches.map(function (entry, i) { return { entry: entry, i: i, r: rank(entry) }; })
      .sort(function (a, b) { return a.r - b.r || a.i - b.i; })
      .map(function (item) { return item.entry; })
      .slice(0, 12);
    var suggestions = [];
    if (!matches.length) suggestions = fuzzyArtists(await buildIndex(), phrase);
    // A later keystroke has already started its own search; drop this one.
    if (seq !== searchSeq) return;
    container.replaceChildren();
    if (!matches.length) {
      var empty = document.createElement("p");
      empty.className = "muted";
      var shown = query.trim();
      if (suggestions.length) {
        empty.textContent = "No exact match for \u201c" + shown + "\u201d. Did you mean:";
        container.appendChild(empty);
        var did = document.createElement("div");
        did.className = "mini-link-grid";
        suggestions.forEach(function (entry) {
          var a = document.createElement("a");
          a.className = "mini-link";
          a.href = entry.href;
          a.textContent = entry.label;
          did.appendChild(a);
        });
        container.appendChild(did);
        return;
      }
      empty.append("We don\u2019t list \u201c" + shown + "\u201d yet. Check the spelling, or ");
      var browse = document.createElement("a");
      browse.href = "/artists";
      browse.textContent = "browse all artists";
      empty.append(browse, ".");
      container.appendChild(empty);
      return;
    }
    var list = document.createElement("div");
    list.className = "mini-link-grid";
    matches.forEach(function (entry) {
      var link = document.createElement("a");
      link.className = "mini-link";
      link.href = entry.href;
      link.textContent = entry.label;
      list.appendChild(link);
    });
    container.appendChild(list);
  }

  // The price chart: the server prints every tour's bars and the first is
  // showing. This lets a visitor pick a tour or slide across its nights, and
  // moves to the next tour every few seconds until they touch it, pause it,
  // scroll away or ask for reduced motion.
  function bootChart() {
    var chart = document.querySelector("[data-home-chart]");
    if (!chart) return;
    var tours = Array.prototype.slice.call(chart.querySelectorAll("[data-tour]"));
    var picks = Array.prototype.slice.call(chart.querySelectorAll("[data-tour-pick]"));
    var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    var playing = tours.length > 1 && !calm.matches;
    var held = false;
    var visible = true;
    var at = 0;
    var play = null;

    function stop() { playing = false; paintPlay(); }
    function paintPlay() {
      if (!play) return;
      play.innerHTML = playing
        ? '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M1 0h3v12H1zM8 0h3v12H8z"/></svg>Pause'
        : '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M1 0l11 6-11 6z"/></svg>Play';
      play.setAttribute("aria-label", playing ? "Pause the changing tours" : "Play through the tours");
    }

    function showNight(tour, index) {
      var plot = tour.querySelector(".hm-plot");
      var bars = plot.querySelectorAll("i");
      var bar = bars[index];
      if (!bar) return;
      var cells = bar.dataset.n.split("|");
      var best = index === Number(plot.dataset.best);
      bars.forEach(function (node, i) { node.classList.toggle("sel", i === index); });
      var cap = tour.querySelector(".hm-cap");
      cap.classList.toggle("is-best", best);
      cap.href = "/artists/" + tour.dataset.tour + "#" + cells[4];
      var figure = cap.querySelector("b");
      var code = /^([A-Z]{3})([\s\u00a0].*)$/.exec(cells[0]);
      figure.textContent = code ? code[2] : cells[0] || "No price yet";
      if (code) {
        var cur = document.createElement("span");
        cur.className = "cur";
        cur.textContent = code[1];
        figure.prepend(cur);
      }
      cap.querySelector("strong").hidden = !best;
      cap.querySelector("[data-cap-when]").textContent = [cells[1], cells[2]].filter(Boolean).join(", ");
      cap.querySelector("[data-cap-seller]").textContent = cells[3];
      var slider = plot.querySelector("input");
      if (slider) slider.setAttribute("aria-valuetext", [cells[1], cells[2], cells[0] || "no price yet", cells[3]].filter(Boolean).join(", "));
    }

    function showTour(index) {
      at = index;
      tours.forEach(function (tour, i) { tour.hidden = i !== index; });
      picks.forEach(function (button, i) {
        button.setAttribute("aria-pressed", String(i === index));
        var row = button.parentNode;
        if (i === index && row.scrollWidth > row.clientWidth) row.scrollTo({ left: button.offsetLeft - row.offsetLeft - 14, behavior: calm.matches ? "auto" : "smooth" });
      });
      var plot = tours[index].querySelector(".hm-plot");
      var slider = plot.querySelector("input");
      slider.value = plot.dataset.best;
      showNight(tours[index], Number(plot.dataset.best));
      chart.classList.remove("grow");
      void chart.offsetWidth;
      chart.classList.add("grow");
    }

    tours.forEach(function (tour) {
      var plot = tour.querySelector(".hm-plot");
      var slider = document.createElement("input");
      slider.type = "range";
      slider.min = "0";
      slider.max = String(plot.querySelectorAll("i").length - 1);
      slider.value = plot.dataset.best;
      slider.setAttribute("aria-label", "Nights, in date order");
      slider.addEventListener("input", function () { stop(); showNight(tour, Number(slider.value)); });
      plot.appendChild(slider);
      showNight(tour, Number(plot.dataset.best));
      var hint = tour.querySelector("[data-slide-hint]");
      if (hint) hint.hidden = false;
    });
    picks.forEach(function (button, index) {
      button.addEventListener("click", function () { stop(); showTour(index); });
    });
    if (tours.length > 1) {
      play = document.createElement("button");
      play.type = "button";
      play.className = "hm-play";
      play.addEventListener("click", function () { playing = !playing; paintPlay(); });
      chart.appendChild(play);
      paintPlay();
      chart.addEventListener("mouseenter", function () { held = true; });
      chart.addEventListener("mouseleave", function () { held = false; });
      if ("IntersectionObserver" in window) new IntersectionObserver(function (entries) { visible = entries[entries.length - 1].isIntersecting; }, { threshold: 0.5 }).observe(chart);
      window.setInterval(function () {
        if (!playing || held || !visible || document.hidden) return;
        // Never move the chart from under a keyboard user.
        var focus = document.activeElement;
        if (focus && focus !== play && chart.contains(focus)) return;
        showTour((at + 1) % tours.length);
      }, 6000);
    }
  }

  function boot() {
    bootChart();
    var main = document.getElementById("ttc-main");
    var form = main && main.querySelector(".hero-search-form");
    var input = form && form.querySelector("input[type=search]");
    if (!main || !form || !input) return;
    main.dataset.homeEnhanced = "true";
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      renderResults(input.value);
      var results = document.getElementById("search-widget");
      if (results) results.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    // Search as you type (debounced), so a visitor sees their artist or show
    // without pressing Search. Clearing the field runs the empty-query path
    // at once, which hides the results section; the `search` event covers the
    // native clear button on input[type=search].
    var typingTimer = 0;
    var handleInput = function () {
      window.clearTimeout(typingTimer);
      if (!input.value.trim()) {
        renderResults("");
        return;
      }
      typingTimer = window.setTimeout(function () { renderResults(input.value); }, 180);
    };
    input.addEventListener("input", handleInput);
    input.addEventListener("search", handleInput);
    var query = new URLSearchParams(window.location.search).get("q");
    if (query) {
      input.value = query;
      renderResults(query);
    }
    // The event index (about 1.5 MB of JSON, mapped on the main thread) is only
    // needed once someone searches, so it loads on first interaction with the
    // field, not at idle: eagerly it was the page's main blocking-time cost
    // (Lighthouse TBT 10 s on mobile settings, 2026-10-25). The cheap link index
    // still warms at idle.
    var prepare = function () { buildLinkIndex(); };
    if ("requestIdleCallback" in window) window.requestIdleCallback(prepare, { timeout: 2000 });
    else window.setTimeout(prepare, 1200);
    var warmEvents = function () { loadEventIndex(); };
    input.addEventListener("focus", warmEvents, { once: true });
    input.addEventListener("pointerdown", warmEvents, { once: true });
    // Keeps the parity contract live without rewriting server-rendered copy.
    if (!proposition.headline || proposition.steps.length !== 3) throw new Error("Homepage proposition unavailable");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
