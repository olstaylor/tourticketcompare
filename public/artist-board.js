/* Route-specific progressive enhancement for server-rendered show boards and
   index pages. It filters and reorders existing cards and tiles; it never
   fetches or reconstructs event/provider data.

   - Artist and artist-city boards (.show-board): one grid of date cards.
   - City and venue boards ([data-show-list]): the same cards in groups (by
     venue or by artist), so they are filtered and shortened but not re-sorted.
   - /artists, /cities, /venues ([data-tile-filter]): a filter box over the
     compact tile lists. */
(function () {
  "use strict";

  function fold(value) {
    return String(value || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }
  function copy(value) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(value);
    return Promise.reject(new Error("clipboard unavailable"));
  }

  function initTileFilter() {
    var box = document.querySelector("[data-tile-filter]");
    var input = box && box.querySelector("input");
    if (!input) return;
    var status = box.querySelector(".tile-filter-count");
    var lists = Array.from(document.querySelectorAll("[data-tile-list]"));
    var items = [];
    lists.forEach(function (list) {
      Array.from(list.children).forEach(function (item) { items.push({ item: item, text: fold(item.textContent) }); });
    });
    if (!items.length) return;
    // "Show all" sections open while a search runs, so matches inside them
    // show, and go back to how the visitor left them when the box is cleared.
    var mores = Array.from(document.querySelectorAll("[data-tile-more]")).map(function (node) {
      return { node: node, open: node.open };
    });
    box.hidden = false;
    input.addEventListener("input", function () {
      var terms = fold(input.value).split(/\s+/).filter(Boolean);
      mores.forEach(function (more) {
        if (terms.length) {
          if (!more.searching) more.open = more.node.open;
          more.searching = true;
          more.node.open = true;
        } else if (more.searching) {
          more.searching = false;
          more.node.open = more.open;
        }
      });
      var shown = 0;
      items.forEach(function (entry) {
        var match = !entry.item.hasAttribute("data-country-off") &&
          terms.every(function (term) { return entry.text.indexOf(term) !== -1; });
        entry.item.hidden = !match;
        if (match) shown += 1;
      });
      // A group with nothing left in it (e.g. "No dates currently listed")
      // hides along with its heading.
      lists.forEach(function (list) {
        var empty = !list.querySelector(":scope > :not([hidden])");
        var group = list.closest(".artist-status-section") || list.closest("[data-tile-more]");
        (group || list).hidden = empty;
      });
      if (status) status.textContent = terms.length ? (shown ? shown + (shown === 1 ? " match" : " matches") : "No matches") : "";
    });
  }

  /* /tours/<year>: "Playing in" and "Venue type" chips. Narrows the artist tiles
     to one country and/or stadiums or arenas, and swaps each tile's facts line
     for the matching counts, read from the data-by-country the server rendered.
     Venue type is the server's name-based match; nothing is fetched or guessed.
     The choice lives in ?country=...&size=... (the page canonical stays the hub). */
  function initCountryChooser() {
    var chooser = document.querySelector("[data-country-chooser]");
    var input = document.querySelector("[data-tile-filter] input");
    if (!chooser || !input) return;
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var status = chooser.querySelector("[data-country-status]");
    var tiles = Array.from(document.querySelectorAll("[data-tile-list] > li[data-by-country]")).map(function (li) {
      var data = {};
      try { data = JSON.parse(li.getAttribute("data-by-country") || "{}"); } catch (e) { data = {}; }
      var meta = li.querySelector(".tile__meta");
      return { li: li, data: data, meta: meta, original: meta ? meta.textContent : "" };
    });
    if (!tiles.length) return;
    var countryButtons = Array.from(chooser.querySelectorAll("button[data-country]"));
    var sizeButtons = Array.from(chooser.querySelectorAll("button[data-size]"));
    var runs = Array.from(document.querySelectorAll("li[data-run-country]"));
    var state = { country: "", size: "" };
    function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
    function sizeCount(row, size) { return size === "stadium" ? row.stadiumCount || 0 : row.arenaCount || 0; }
    function apply() {
      var country = state.country, size = state.size, count = 0;
      tiles.forEach(function (tile) {
        var rows = country ? (tile.data[country] ? [tile.data[country]] : []) : Object.keys(tile.data).map(function (k) { return tile.data[k]; });
        var matched = size ? rows.reduce(function (n, row) { return n + sizeCount(row, size); }, 0) : rows.length;
        var off = (country || size) ? matched === 0 : false;
        if (off) tile.li.setAttribute("data-country-off", ""); else tile.li.removeAttribute("data-country-off");
        if (!off) count += 1;
        if (!tile.meta) return;
        if (size && !off) {
          tile.meta.textContent = [plural(matched, size + " date", size + " dates"), country || plural(rows.filter(function (row) { return sizeCount(row, size) > 0; }).length, "country", "countries")].join(" · ");
        } else if (country && !off) {
          var row = tile.data[country];
          var a = months[row.firstMonth - 1], b = months[row.lastMonth - 1];
          tile.meta.textContent = [plural(row.showCount, "date", "dates"), plural(row.cityCount, "city", "cities"), country, a === b ? a : a + "–" + b].join(" · ");
        } else tile.meta.textContent = tile.original;
      });
      countryButtons.forEach(function (button) { button.setAttribute("aria-pressed", String(button.getAttribute("data-country") === country)); });
      sizeButtons.forEach(function (button) { button.setAttribute("aria-pressed", String(button.getAttribute("data-size") === size)); });
      var label = (size === "stadium" ? "stadium " : size === "arena" ? "arena " : "") + "dates";
      if (status) status.textContent = country || size ? plural(count, "artist", "artists") + " with 2027 " + label + (country ? " in " + country : "") + "." : "";
      // The "Longest city runs" tiles follow the country (not the venue type).
      runs.forEach(function (li) {
        if (country && li.getAttribute("data-run-country") !== country) li.setAttribute("data-country-off", "");
        else li.removeAttribute("data-country-off");
      });
      input.dispatchEvent(new Event("input"));
      if (runs.length) {
        var runSection = runs[0].closest("section");
        if (runSection) runSection.hidden = !runs.some(function (li) { return !li.hidden; });
        Array.from(document.querySelectorAll(".guide-more-events")).forEach(function (more) {
          if (!more.querySelector("li[data-run-country]")) return;
          var shown = Array.from(more.querySelectorAll("li")).filter(function (li) { return !li.hidden; }).length;
          more.hidden = shown === 0;
          var summary = more.querySelector("summary");
          if (summary) {
            if (!summary.hasAttribute("data-original")) summary.setAttribute("data-original", summary.textContent);
            summary.textContent = state.country
              ? "Show " + shown + " more city " + (shown === 1 ? "run" : "runs")
              : summary.getAttribute("data-original");
          }
        });
      }
      try {
        var url = new URL(window.location.href);
        if (country) url.searchParams.set("country", country); else url.searchParams.delete("country");
        if (size) url.searchParams.set("size", size); else url.searchParams.delete("size");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      } catch (e) { /* history unavailable: the filter still works */ }
    }
    countryButtons.forEach(function (button) {
      button.addEventListener("click", function () { state.country = button.getAttribute("data-country") || ""; apply(); });
    });
    sizeButtons.forEach(function (button) {
      button.addEventListener("click", function () { state.size = button.getAttribute("data-size") || ""; apply(); });
    });
    chooser.hidden = false;
    try {
      var params = new URL(window.location.href).searchParams;
      var wantedCountry = params.get("country"), wantedSize = params.get("size");
      if (wantedCountry && countryButtons.some(function (b) { return b.getAttribute("data-country") === wantedCountry; })) state.country = wantedCountry;
      if (wantedSize && sizeButtons.some(function (b) { return b.getAttribute("data-size") === wantedSize; })) state.size = wantedSize;
      if (state.country || state.size) apply();
    } catch (e) { /* no query string support: start unfiltered */ }
  }

  function initBoard() {
    var section = document.querySelector(".show-board") || document.querySelector("[data-show-list]");
    var grids = section ? Array.from(section.querySelectorAll("[data-show-grid]")) : [];
    if (!grids.length) return;
    // City and venue boards group their cards; their order is the server's.
    var grouped = !section.classList.contains("show-board");
    var groups = grouped ? Array.from(section.querySelectorAll("[data-show-group]")) : [];
    var grid = grids[0];
    var cards = Array.from(section.querySelectorAll("article.show-card[data-show-json]"));

    function parseCard(card) {
      try { return { card: card, show: JSON.parse(card.getAttribute("data-show-json") || "{}") }; }
      catch (error) { return null; }
    }
    var entries = cards.map(parseCard).filter(Boolean);
    if (entries.length < 2) return;
    entries.forEach(function (entry) { entry.group = grouped ? entry.card.closest("[data-show-group]") : null; });

    function values(key, source) {
      return Array.from(new Set(source.map(function (entry) { return String(entry.show[key] || "").trim(); }).filter(Boolean))).sort();
    }
    function option(value, label) {
      var node = document.createElement("option");
      node.value = value;
      node.textContent = label;
      return node;
    }
    function select(label, allLabel, items) {
      var node = document.createElement("select");
      node.className = "show-filter-select";
      node.setAttribute("aria-label", label);
      node.appendChild(option("", allLabel));
      items.forEach(function (item) { node.appendChild(option(item, item)); });
      return node;
    }
    function dateValue(show) {
      var value = Date.parse(String(show.dateTimeISO || show.datetime_iso || ""));
      return Number.isFinite(value) ? value : 0;
    }

    var params = new URLSearchParams(window.location.search);
    var state = {
      query: String(params.get("showQuery") || "").trim(),
      country: String(params.get("country") || "").trim(),
      city: String(params.get("city") || "").trim(),
      sort: "soonest"
    };
    var bar = document.createElement("div");
    bar.className = "show-filter-bar";
    var query = document.createElement("input");
    query.type = "search";
    query.className = "show-filter-input";
    query.placeholder = grouped ? "Search by artist, venue, or tour" : "Search by city, venue, or tour";
    query.setAttribute("aria-label", "Search listed shows by artist, city, country, venue, event, or tour name");
    query.value = state.query;
    // A select only earns its place when it has more than one value to pick:
    // a one-city page gets no city select.
    var countryValues = values("country", entries);
    var cityValues = values("city", entries);
    var country = countryValues.length > 1 ? select("Filter by country", "All countries", countryValues) : null;
    var city = cityValues.length > 1 ? select("Filter by city", "All cities", cityValues) : null;
    var sort = null;
    if (!grouped) {
      sort = select("Sort by date", "Soonest first", ["Latest first"]);
      sort.options[1].value = "latest";
    }
    var reset = document.createElement("button");
    reset.type = "button";
    reset.className = "show-filter-reset";
    reset.textContent = "Clear filters";
    var share = reset.cloneNode(true);
    share.textContent = "Copy filtered view";
    var count = document.createElement("p");
    count.className = "muted show-filter-count";
    count.setAttribute("role", "status");
    // Keep country visible on multi-country artist boards. City, sort and the
    // utility buttons stay behind "Filters"; grouped boards keep their layout.
    var visibleCountry = !grouped && country;
    // Remaining controls sit behind one "Filters"
    // toggle, so the first date is not pushed a screen down by six controls.
    // It opens on load when the URL already carries a country or city filter.
    var hasExtra = Boolean(country || city || sort);
    var filtersId = "show-filter-extra";
    var filtersToggle = document.createElement("button");
    filtersToggle.type = "button";
    filtersToggle.className = "show-filter-reset show-filter-toggle";
    filtersToggle.textContent = "Filters";
    filtersToggle.setAttribute("aria-controls", filtersId);
    var extra = document.createElement("div");
    extra.className = "show-filter-extra";
    extra.id = filtersId;
    function setFiltersOpen(open) {
      extra.hidden = !open;
      filtersToggle.setAttribute("aria-expanded", open ? "true" : "false");
    }
    // Long boards show the first BOARD_LIMIT dates, then one button for the
    // rest. Every card stays in the HTML (no-JS visitors and crawlers see them
    // all); a search or filter always shows every match, and a link or month
    // jump to a later date expands the board first.
    // Grouped boards cap each group instead (GROUP_LIMIT dates per venue or
    // artist), so every group stays on screen rather than the first one or two
    // filling the whole allowance.
    // A server-set data-board-limit (shorter-board trial, 2026-12-06) opens
    // the board at that many dates; the server only sets it on long boards.
    var boardLimitAttr = parseInt(section.getAttribute("data-board-limit") || "", 10);
    var BOARD_LIMIT = boardLimitAttr > 0 ? boardLimitAttr : 15;
    var GROUP_LIMIT = 3;
    var expanded = boardLimitAttr > 0 ? entries.length <= BOARD_LIMIT : entries.length <= BOARD_LIMIT + 5;
    var more = document.createElement("button");
    more.type = "button";
    more.className = "button button-secondary show-board-more";
    more.hidden = true;
    // A search that matches nothing used to leave only "Showing 0 of N" above
    // an empty space. Say so in the board itself, with a way back.
    var empty = document.createElement("div");
    empty.className = "show-board-empty";
    empty.hidden = true;
    var emptyText = document.createElement("p");
    var emptyReset = document.createElement("button");
    emptyReset.type = "button";
    emptyReset.className = "button button-secondary";
    emptyReset.textContent = "Show all dates";
    empty.append(emptyText, emptyReset);

    function refreshCityOptions(preferred) {
      if (!city) {
        state.city = "";
        return;
      }
      var source = state.country
        ? entries.filter(function (entry) { return String(entry.show.country || "").trim() === state.country; })
        : entries;
      var allowed = values("city", source);
      city.replaceChildren(option("", "All cities"));
      allowed.forEach(function (item) { city.appendChild(option(item, item)); });
      if (preferred && allowed.indexOf(preferred) !== -1) {
        state.city = preferred;
        city.value = preferred;
      } else {
        state.city = "";
        city.value = "";
      }
    }

    if (country && Array.from(country.options).some(function (item) { return item.value === state.country; })) country.value = state.country;
    else state.country = "";
    refreshCityOptions(state.city);

    function updateUrl() {
      var url = new URL(window.location.href);
      [["showQuery", state.query], ["country", state.country], ["city", state.city]].forEach(function (item) {
        if (item[1]) url.searchParams.set(item[0], item[1]);
        else url.searchParams.delete(item[0]);
      });
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
    function apply() {
      var terms = fold(state.query).split(/\s+/).filter(Boolean);
      var visible = entries.filter(function (entry) {
        var show = entry.show;
        if (state.country && String(show.country || "").trim() !== state.country) return false;
        if (state.city && String(show.city || "").trim() !== state.city) return false;
        var haystack = fold([show.artist_name, show.city, show.country, show.venue, show.event_name, show.tour_name].join(" "));
        return terms.every(function (term) { return haystack.indexOf(term) !== -1; });
      });
      if (!grouped) {
        visible.sort(function (a, b) {
          var difference = dateValue(a.show) - dateValue(b.show);
          return state.sort === "latest" ? -difference : difference;
        });
      }
      var filtered = Boolean(state.query || state.country || state.city);
      var capped = !expanded && !filtered && visible.length > BOARD_LIMIT;
      var shown = visible;
      if (capped && grouped) {
        var perGroup = new Map();
        shown = visible.filter(function (entry) {
          var used = perGroup.get(entry.group) || 0;
          perGroup.set(entry.group, used + 1);
          return used < GROUP_LIMIT;
        });
        capped = shown.length < visible.length;
      } else if (capped) {
        shown = visible.slice(0, BOARD_LIMIT);
      }
      entries.forEach(function (entry) { entry.card.hidden = shown.indexOf(entry) === -1; });
      if (!grouped) visible.forEach(function (entry) { grid.appendChild(entry.card); });
      groups.forEach(function (group) { group.hidden = !group.querySelector("article.show-card:not([hidden])"); });
      count.textContent = "Showing " + shown.length + " of " + entries.length + " listed dates";
      more.hidden = !capped;
      more.textContent = "Show all " + visible.length + " dates";
      empty.hidden = visible.length > 0;
      emptyText.textContent = state.query
        ? "No listed dates match \u201c" + state.query + "\u201d. Try a city or venue name, or clear the search."
        : "No listed dates match these filters.";
      updateUrl();
    }
    function expandTo(anchorId) {
      var target = anchorId ? document.getElementById(anchorId) : null;
      if (!target || !section.contains(target) || !target.hidden) return;
      if (!expanded) {
        expanded = true;
        apply();
      }
      // Still hidden means an active filter excludes it; clear the filters so
      // the jump lands instead of silently doing nothing.
      if (target.hidden && (state.query || state.country || state.city)) resetAll();
      if (!target.hidden) target.scrollIntoView({ block: "start" });
    }
    more.addEventListener("click", function () {
      expanded = true;
      apply();
    });
    // A month jump or a shared #show- link can point past the first dates.
    window.addEventListener("hashchange", function () { expandTo(decodeURIComponent(window.location.hash.slice(1))); });
    section.addEventListener("click", function (event) {
      var jump = event.target && event.target.closest ? event.target.closest(".show-board-jump a[href^='#']") : null;
      if (jump) expandTo(decodeURIComponent(jump.getAttribute("href").slice(1)));
    });
    function resetAll() {
      state = { query: "", country: "", city: "", sort: "soonest" };
      query.value = "";
      if (shortcut) field.value = "";
      if (country) country.value = "";
      refreshCityOptions("");
      if (sort) sort.selectedIndex = 0;
      apply();
    }
    query.addEventListener("input", function () { state.query = query.value.trim(); apply(); });
    if (country) {
      country.addEventListener("change", function () {
        state.country = country.value;
        refreshCityOptions(state.city);
        apply();
      });
    }
    if (city) city.addEventListener("change", function () { state.city = city.value; apply(); });
    if (sort) sort.addEventListener("change", function () { state.sort = sort.value || "soonest"; apply(); });
    reset.addEventListener("click", resetAll);
    emptyReset.addEventListener("click", function () {
      resetAll();
      query.focus();
    });
    share.addEventListener("click", function () {
      updateUrl();
      copy(window.location.href).then(function () {
        share.textContent = "Copied filtered view";
        window.setTimeout(function () { share.textContent = "Copy filtered view"; }, 1800);
      }).catch(function () {
        share.textContent = "Copy failed";
        window.setTimeout(function () { share.textContent = "Copy filtered view"; }, 1800);
      });
    });
    if (hasExtra) {
      [visibleCountry ? null : country, city, sort, reset, share].forEach(function (node) { if (node) extra.appendChild(node); });
      bar.append(query);
      if (visibleCountry) bar.append(country);
      bar.append(filtersToggle, extra);
      setFiltersOpen(Boolean(state.country || state.city));
      filtersToggle.addEventListener("click", function () { setFiltersOpen(extra.hidden); });
    } else {
      bar.append(query);
    }
    var first = grouped ? groups[0] || grid : grid;
    var last = grouped ? groups[groups.length - 1] || grid : grid;
    first.before(bar, count);

    // The lead is a shortcut to the existing board, never a second filter state.
    // Keep the full controls beside the results for refinements and deep links.
    var shortcut = !grouped && document.querySelector("[data-artist-date-search]");
    if (shortcut) {
      var field = shortcut.querySelector("input");
      field.value = query.value;
      query.addEventListener("input", function () { field.value = query.value; });
      shortcut.querySelector("form").addEventListener("submit", function (event) {
        event.preventDefault();
        query.value = field.value;
        state.query = query.value.trim();
        apply();
        count.tabIndex = -1;
        count.focus({ preventScroll: true });
        bar.scrollIntoView({ block: "center" });
      });
      shortcut.hidden = false;
    }
    last.after(more);
    more.after(empty);
    // A deep link to a date beyond the first BOARD_LIMIT keeps the board open.
    var initialTarget = window.location.hash ? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) : null;
    if (initialTarget && section.contains(initialTarget)) {
      var ordered = grouped
        ? entries
        : entries.slice().sort(function (a, b) { return dateValue(a.show) - dateValue(b.show); });
      var targetEntry = ordered.filter(function (entry) { return entry.card === initialTarget; })[0];
      var position = grouped && targetEntry
        ? ordered.filter(function (entry) { return entry.group === targetEntry.group; }).indexOf(targetEntry)
        : ordered.indexOf(targetEntry);
      if (position >= (grouped ? GROUP_LIMIT : BOARD_LIMIT)) expanded = true;
    }
    apply();
    setupRows(section);
    restoreReturnPosition();
  }

  // Phone date rows (22 Dec 2026): below 620px each date is a short row (date, city and venue,
  // lowest listed price) that opens to show every seller in the same order. Cards stay whole in
  // the HTML, so no-JS visitors, crawlers and desktop see the full card. Set ROWS_FIRST_OPEN to
  // false for "all closed".
  var ROWS_FIRST_OPEN = true;
  // The toggle's spoken name says which date it opens and what it does.
  function labelRow(card, isOpen) {
    var toggle = card.querySelector(":scope > .show-row-toggle");
    var title = card.querySelector(".show-card-title");
    var low = toggle ? toggle.querySelector(".row-low") : null;
    if (!toggle) return;
    var name = (title ? title.textContent.trim() : "This date");
    toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    toggle.setAttribute("aria-label", isOpen ? "Hide sellers for " + name : name + ", " + (low ? low.textContent.trim() : "") + ". Show sellers");
  }
  function openRowCard(card) {
    if (!card || !card.classList.contains("show-card") || !card.querySelector(":scope > .show-row-toggle")) return;
    card.classList.add("row-open");
    labelRow(card, true);
  }
  function setupRows(section) {
    if (!section || !window.matchMedia) return;
    var cards = Array.prototype.slice.call(section.querySelectorAll("article.show-card"));
    if (!cards.length) return;
    cards.forEach(function (card, index) {
      var body = card.querySelector(":scope > .show-card-body");
      if (!body || card.querySelector(":scope > .show-row-toggle")) return;
      var button = document.createElement("button");
      button.type = "button";
      button.className = "show-row-toggle";
      button.setAttribute("aria-expanded", "false");
      var low = card.querySelector(".provider-cta-lowest");
      var closed = document.createElement("span");
      closed.className = "row-low";
      var strong = low ? low.querySelector("strong") : null;
      if (strong) {
        var seller = "";
        Array.prototype.forEach.call(low.childNodes, function (node) {
          if (node.nodeType === 3) seller += node.textContent;
        });
        seller = seller.replace(/^\s*on\s+/, "").trim();
        var price = document.createElement("b");
        price.textContent = strong.textContent.replace(/^\s*Lowest listed:\s*/, "");
        closed.append("Lowest: ", price, seller ? " \u00b7 " + seller : "");
        if (/stubhub/i.test(seller)) closed.append(" \u00b7 before fees");
      } else {
        closed.textContent = "Compare sellers";
      }
      var open = document.createElement("span");
      open.className = "row-hide";
      open.textContent = "Hide sellers";
      button.append(closed, open);
      body.after(button);
      labelRow(card, false);
      if (ROWS_FIRST_OPEN && index === 0) openRowCard(card);
    });
    // Tapping the date box, city, venue, time or the empty part of a card's header does something:
    // on phones it opens or closes the row, on wider screens it goes to the date's own page.
    // Links, buttons and form controls keep their own behaviour.
    section.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest || target.closest("a, button, input, select, textarea, label, summary")) return;
      var header = target.closest(".show-date-badge, .show-card-body");
      var card = header ? header.closest("article.show-card") : null;
      if (!card) return;
      var toggle = card.querySelector(":scope > .show-row-toggle");
      if (section.classList.contains("rows-on") && toggle) {
        toggle.click();
        return;
      }
      var link = card.querySelector(".show-card-title-link");
      if (link) link.click();
    });
    section.addEventListener("click", function (event) {
      var toggle = event.target && event.target.closest ? event.target.closest(".show-row-toggle") : null;
      if (!toggle) return;
      var card = toggle.closest(".show-card");
      labelRow(card, card.classList.toggle("row-open"));
    });
    var query = window.matchMedia("(max-width: 620px)");
    var sync = function () { section.classList.toggle("rows-on", query.matches); };
    sync();
    if (query.addEventListener) query.addEventListener("change", sync);
    var fromHash = function () {
      var id = decodeURIComponent((window.location.hash || "").slice(1));
      if (id) openRowCard(document.getElementById(id));
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
  }

  // Back from a date's page: the browser restores its own scroll offset before the board has
  // filtered, folded and priced itself, so it lands somewhere else. Remember which card the
  // visitor left and put that card back in view. Filters already survive in the URL.
  var RETURN_KEY = "ttc-board-return";
  function restoreReturnPosition() {
    try {
      var saved = JSON.parse(window.sessionStorage.getItem(RETURN_KEY) || "null");
      window.sessionStorage.removeItem(RETURN_KEY);
      var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
      if (!saved || !nav || nav.type !== "back_forward" || saved.path !== window.location.pathname + window.location.search) return;
      var card = saved.id ? document.getElementById(saved.id) : null;
      if (!card) return;
      if (card.hidden) {
        var more = document.querySelector(".show-board-more");
        if (more) more.click();
      }
      if (card.hidden) return;
      openRowCard(card);
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      var land = function () { card.scrollIntoView({ block: "center" }); };
      land();
      window.addEventListener("load", function () { window.setTimeout(land, 0); });
    } catch (error) {
      /* storage blocked: the browser's own restore stands */
    }
  }
  document.addEventListener("click", function (event) {
    var link = event.target && event.target.closest ? event.target.closest(".show-card a[href]") : null;
    if (!link || link.target === "_blank" || link.hasAttribute("data-copy-show-link") || /^#/.test(link.getAttribute("href") || "")) return;
    var card = link.closest(".show-card");
    if (!card || !card.id) return;
    try {
      window.sessionStorage.setItem(RETURN_KEY, JSON.stringify({ id: card.id, path: window.location.pathname + window.location.search }));
    } catch (error) { /* ignore */ }
  });

  initTileFilter();
  initCountryChooser();
  initBoard();

  document.addEventListener("click", function (event) {
    var action = event.target && event.target.closest ? event.target.closest("[data-copy-show-link]") : null;
    if (!action) return;
    event.preventDefault();
    var anchorId = String(action.getAttribute("data-copy-show-link") || "").trim();
    if (!anchorId) return;
    // Remember the real label once, so a second click inside the reset delay
    // cannot capture "Copied" as the label to restore.
    if (!action.dataset.copyLabel) action.dataset.copyLabel = action.textContent;
    var label = action.dataset.copyLabel;
    var flash = function (text) {
      action.textContent = text;
      window.clearTimeout(Number(action.dataset.copyTimer || 0));
      action.dataset.copyTimer = String(window.setTimeout(function () { action.textContent = label; }, 1800));
    };
    copy(window.location.origin + window.location.pathname + "#" + anchorId).then(function () {
      flash("Copied");
    }).catch(function () {
      flash("Copy failed");
    });
  });

  document.querySelectorAll("form[data-watchlist-shell]").forEach(function (form) {
    var button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = false;
  });
})();
