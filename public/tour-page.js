/* Artist page: the city and night list ([data-night-list]). The rows are native
   <details> and every price and seller link is already in the HTML; this only
   adds the smooth opening, one city and one night open at a time, the country
   and search filters, the low-to-high order, and opening the right rows for a #show- link. */
(function () {
  "use strict";
  var list = document.querySelector("[data-night-list]");
  if (!list) return;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var cities = Array.prototype.slice.call(list.querySelectorAll("[data-city]"));
  var EASE = "cubic-bezier(.2,.7,.2,1)";

  function body(row) { return row.querySelector(":scope > summary").nextElementSibling; }
  function finish(row) {
    if (row.rowMotion) { row.rowMotion.onfinish = null; row.rowMotion.cancel(); row.rowMotion = null; }
    row.classList.remove("closing");
  }
  function slide(row, open, instant) {
    var panel = body(row);
    var from = row.open ? panel.getBoundingClientRect().height : 0;
    finish(row);
    if (open) row.open = true;
    if (instant || calm.matches || !panel.animate) { row.open = open; return; }
    var to = open ? panel.getBoundingClientRect().height : 0;
    var pad = getComputedStyle(panel);
    var frames = open
      ? [{ height: from + "px", paddingBottom: "0px" }, { height: to + "px", paddingBottom: pad.paddingBottom }]
      : [{ height: from + "px", paddingBottom: pad.paddingBottom }, { height: "0px", paddingBottom: "0px" }];
    if (!open) row.classList.add("closing");
    row.rowMotion = panel.animate(frames, { duration: 300, easing: EASE });
    row.rowMotion.onfinish = function () {
      row.rowMotion = null;
      row.classList.remove("closing");
      if (!open) row.open = false;
    };
  }
  // Rows that close together with this one opening: other cities, or the other
  // nights of the same city.
  function siblings(row) {
    return row.hasAttribute("data-city")
      ? cities.filter(function (city) { return city !== row && city.open; })
      : Array.prototype.filter.call(row.closest(".nights").querySelectorAll(".night > details[open]"), function (night) { return night !== row; });
  }
  // A long row closing above would pull the tapped one off the screen, so those
  // close at once and the page is held where it was.
  function openRow(row, instant) {
    var head = row.querySelector(":scope > summary");
    var top = head.getBoundingClientRect().top;
    siblings(row).forEach(function (other) {
      slide(other, false, instant || Boolean(other.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING));
    });
    var shift = head.getBoundingClientRect().top - top;
    if (shift) window.scrollBy({ top: shift, behavior: "instant" });
    slide(row, true, instant);
  }
  list.addEventListener("click", function (event) {
    var head = event.target.closest ? event.target.closest("summary") : null;
    var row = head && head.parentNode;
    if (!row || !(row.hasAttribute("data-city") || row.parentNode.classList.contains("night"))) return;
    event.preventDefault();
    if (row.open && !row.classList.contains("closing")) {
      // The heading of a long city stays on screen; closing it from there must
      // not leave the visitor further down the page.
      if (row.getBoundingClientRect().top < 74) row.scrollIntoView({ block: "start", behavior: "instant" });
      slide(row, false);
    }
    else openRow(row);
  });

  // Country and search. The choice stays in the address, as it did before, so a
  // filtered view can be shared and survives going back.
  var filters = list.querySelector("[data-night-filters]");
  var country = list.querySelector("[data-night-country]");
  var search = list.querySelector("[data-night-search]");
  var empty = list.querySelector("[data-night-empty]");
  // A long city page folds its later rows behind one button. Searching, sorting
  // or a link to a night shows them all.
  var more = list.querySelector("[data-night-more]");
  var limit = more && cities.length > Number(list.getAttribute("data-night-limit")) + 3 ? Number(list.getAttribute("data-night-limit")) : 0;
  function limitRows() {
    cities.forEach(function (city, index) { city.classList.toggle("later", Boolean(limit) && index >= limit); });
    if (more) more.hidden = !limit;
  }
  function showAllRows() { if (limit) { limit = 0; limitRows(); } }
  if (more) {
    more.addEventListener("click", function () {
      var next = cities[limit];
      showAllRows();
      if (next) next.querySelector("summary").focus({ preventScroll: true });
    });
    limitRows();
  }
  function fold(value) { return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function apply(fromUser) {
    var place = country ? country.value : "";
    var terms = fold(search ? search.value : "").split(/\s+/).filter(Boolean);
    var shown = 0;
    if (place || terms.length) showAllRows();
    cities.forEach(function (city) {
      var text = fold(city.getAttribute("data-search"));
      var match = (!place || city.getAttribute("data-country") === place) && terms.every(function (term) { return text.indexOf(term) !== -1; });
      city.hidden = !match;
      if (match) shown += 1;
    });
    empty.hidden = shown > 0;
    empty.textContent = shown ? "" : "No nights match. Clear the search, or try another " + (list.getAttribute("data-night-what") || "city or venue") + ".";
    if (!fromUser) return;
    try {
      var url = new URL(window.location.href);
      if (place) url.searchParams.set("country", place); else url.searchParams.delete("country");
      if (search && search.value.trim()) url.searchParams.set("showQuery", search.value.trim()); else url.searchParams.delete("showQuery");
      // An older shared link's ?city= would bring a cleared search back.
      if (search) url.searchParams.delete("city");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    } catch (error) { /* the filter still works */ }
  }
  if (filters) {
    filters.hidden = false;
    var params = new URLSearchParams(window.location.search);
    if (country) {
      var wanted = params.get("country") || "";
      if (Array.prototype.some.call(country.options, function (item) { return item.value === wanted; })) country.value = wanted;
      country.addEventListener("change", function () { apply(true); });
    }
    if (search) {
      search.value = params.get("showQuery") || params.get("city") || "";
      search.addEventListener("input", function () { apply(true); });
    }
    apply(false);
  }

  // Cities in date order, or by lowest price. The rows themselves move, so the
  // keyboard order matches what is on screen.
  var sorter = list.querySelector("[data-night-sort]");
  if (sorter) {
    sorter.hidden = false;
    sorter.addEventListener("click", function () {
      var cheap = sorter.getAttribute("aria-pressed") !== "true";
      showAllRows();
      sorter.setAttribute("aria-pressed", String(cheap));
      var figure = function (city) { return Number(city.getAttribute("data-sort-price")) || Infinity; };
      var order = cheap ? cities.slice().sort(function (a, b) { var x = figure(a), y = figure(b); return x === y ? cities.indexOf(a) - cities.indexOf(b) : x - y; }) : cities;
      var parent = cities[0].parentNode;
      order.forEach(function (city) { parent.appendChild(city); });
    });
  }

  function showNight(id, instant) {
    var night = id ? document.getElementById(id) : null;
    if (!night || !list.contains(night)) return false;
    var city = night.closest("[data-city]");
    if (city && city.hidden) {
      if (country) country.value = "";
      if (search) search.value = "";
      apply(true);
    }
    if (city && city.classList.contains("later")) showAllRows();
    if (city && !city.open) openRow(city, true);
    var row = night.querySelector(":scope > details");
    if (!row.open) openRow(row, true);
    // The city's heading stays on screen: land the date below it, not under it.
    // One city's own page has no such heading, only the site's header.
    var head = city && city.querySelector(":scope > summary");
    night.style.scrollMarginTop = (head ? Math.ceil((parseFloat(window.getComputedStyle(head).top) || 0) + head.offsetHeight + 8) : 80) + "px";
    night.scrollIntoView({ block: "start", behavior: instant || calm.matches ? "instant" : "smooth" });
    return true;
  }
  function hashId() { try { return decodeURIComponent(window.location.hash.slice(1)); } catch (error) { return ""; } }
  window.addEventListener("hashchange", function () { showNight(hashId()); });
  // The same link tapped twice does not change the hash.
  document.addEventListener("click", function (event) {
    var link = event.target.closest ? event.target.closest('a[href^="#show-"]') : null;
    if (link && link.getAttribute("href") === window.location.hash) showNight(hashId());
  });

  // Back from a show's own page: open the same night again.
  var KEY = "ttc-night-return";
  var here = window.location.pathname;
  list.addEventListener("click", function (event) {
    var link = event.target.closest ? event.target.closest("a[data-event-page-link]") : null;
    var night = link && link.closest(".night");
    if (!night || !night.id) return;
    try { window.sessionStorage.setItem(KEY, JSON.stringify({ id: night.id, path: here })); } catch (error) { /* storage blocked */ }
  });
  function restore() {
    try {
      var saved = JSON.parse(window.sessionStorage.getItem(KEY) || "null");
      window.sessionStorage.removeItem(KEY);
      var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
      return Boolean(saved && saved.path === here && nav && nav.type === "back_forward" && showNight(saved.id, true));
    } catch (error) { return false; }
  }

  if (restore() || showNight(hashId(), true)) return;
  if (!calm.matches) list.classList.add("grow");
})();
