/* Price snapshot history panels on show cards (artist, artist-city, city,
   venue and comparison-hub pages). Split out of artist-board.js on 2026-09-24:
   that module exits on pages without an artist board, so the "Show price
   snapshot history" buttons on city and venue cards did nothing.

   The price-drop interest form is rendered once per page as
   <template id="price-alert-interest-template"> and cloned into a panel the
   first time it opens, instead of being repeated, hidden, inside every card
   (~1.3 KB and ten elements per card on large boards). The panel only ever
   opens with JavaScript, so nothing is lost without it. */
(function () {
  "use strict";

  // Price charts (artist, price guide, event): range switch and tap or hover
  // values. Runs on any page with a server-rendered chart; nothing here is
  // needed to read the chart, it only adds the value under a finger or cursor.
  (function initCharts() {
    var plots = document.querySelectorAll(".price-chart-plot[data-chart-points]");
    if (!plots.length) return;
    function money(value, currency) {
      try {
        return new Intl.NumberFormat("en-US", { style: "currency", currency: currency, maximumFractionDigits: value % 1 ? 2 : 0 }).format(value);
      } catch (e) {
        return currency + " " + value;
      }
    }
    function dayLabel(day) {
      var d = new Date(day + "T00:00:00Z");
      return isNaN(d) ? day : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    }
    Array.prototype.forEach.call(plots, function (plot) {
      var currency = plot.getAttribute("data-currency") || "USD";
      var pts = String(plot.getAttribute("data-chart-points") || "").split(",").map(function (item) {
        var parts = item.split(":");
        return { day: parts[0], t: Date.parse(parts[0] + "T00:00:00Z"), price: Number(parts[1]), by: parts[2] || "" };
      }).filter(function (p) { return isFinite(p.t) && isFinite(p.price); });
      if (pts.length < 2) return;
      var svg = plot.querySelector("svg");
      var marker = document.createElement("div");
      marker.className = "price-chart-marker";
      var tip = document.createElement("div");
      tip.className = "price-chart-tip";
      marker.hidden = tip.hidden = true;
      var live = document.createElement("div");
      live.className = "sr-only";
      live.setAttribute("role", "status");
      live.setAttribute("aria-live", "polite");
      plot.appendChild(live);
      plot.appendChild(marker);
      plot.appendChild(tip);
      var index = pts.length - 1;
      function show(i) {
        index = Math.max(0, Math.min(pts.length - 1, i));
        var span = pts[pts.length - 1].t - pts[0].t;
        // The drawing pads 8 of 320 units on each side, so map time into that band.
        var box = svg ? svg.getBoundingClientRect() : plot.getBoundingClientRect();
        var host = plot.getBoundingClientRect();
        var frac = span > 0 ? (pts[index].t - pts[0].t) / span : 0;
        var left = box.left - host.left + box.width * (0.025 + 0.95 * frac);
        marker.style.left = left + "px";
        tip.textContent = dayLabel(pts[index].day) + ": " + money(pts[index].price, currency) + (pts[index].by ? " (" + pts[index].by + ")" : "");
        live.textContent = tip.textContent;
        marker.hidden = tip.hidden = false;
        var half = tip.offsetWidth / 2 + 4;
        tip.style.left = Math.max(half, Math.min(host.width - half, left)) + "px";
      }
      function fromPointer(event) {
        var box = svg ? svg.getBoundingClientRect() : plot.getBoundingClientRect();
        var frac = (event.clientX - box.left) / box.width;
        frac = Math.max(0, Math.min(1, (frac - 0.025) / 0.95));
        var target = pts[0].t + frac * (pts[pts.length - 1].t - pts[0].t);
        var best = 0;
        for (var i = 1; i < pts.length; i += 1) if (Math.abs(pts[i].t - target) < Math.abs(pts[best].t - target)) best = i;
        show(best);
      }
      plot.addEventListener("pointermove", fromPointer);
      plot.addEventListener("pointerdown", fromPointer);
      plot.addEventListener("pointerleave", function (event) { if (event.pointerType === "mouse") marker.hidden = tip.hidden = true; });
      plot.addEventListener("keydown", function (event) {
        if (event.key === "ArrowLeft") { show(index - 1); event.preventDefault(); }
        else if (event.key === "ArrowRight") { show(index + 1); event.preventDefault(); }
        else if (event.key === "Escape") marker.hidden = tip.hidden = true;
      });
      plot.setAttribute("role", "group");
      plot.setAttribute("aria-label", "Price chart. Use the left and right arrow keys to read each day's price.");
    });
    Array.prototype.forEach.call(document.querySelectorAll(".price-chart-figure"), function (figure) {
      var switcher = figure.querySelector(".price-chart-range");
      if (!switcher) return;
      var views = figure.querySelectorAll(".price-chart-view");
      function select(range) {
        Array.prototype.forEach.call(views, function (view) { view.hidden = view.getAttribute("data-range") !== range; });
        Array.prototype.forEach.call(switcher.querySelectorAll("button"), function (button) {
          button.setAttribute("aria-pressed", button.getAttribute("data-range") === range ? "true" : "false");
        });
      }
      switcher.hidden = false;
      switcher.addEventListener("click", function (event) {
        var button = event.target.closest("button[data-range]");
        if (button) select(button.getAttribute("data-range"));
      });
      select(switcher.querySelector('button[data-range="30d"]') ? "30d" : "all");
    });
  })();

  if (!document.querySelector("[data-price-history], form[data-price-alert-interest]")) return;

  // Clone the page's single interest form into this panel, bound to this
  // card's artist and event. Returns null when the page carries no template.
  function ensureInterestForm(panel, wrap) {
    var existing = panel.querySelector("form[data-price-alert-interest]");
    if (existing) return existing;
    var template = document.getElementById("price-alert-interest-template");
    if (!template || !template.content) return null;
    var form = template.content.querySelector("form");
    if (!form) return null;
    form = form.cloneNode(true);
    var showId = String(wrap.dataset.priceHistory || "");
    var suffix = showId.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    form.setAttribute("data-price-alert-interest", String(wrap.dataset.priceHistoryArtist || ""));
    form.setAttribute("data-event-id", showId);
    var label = form.querySelector("label[for]");
    var input = form.querySelector('input[name="email"]');
    if (label && input) {
      input.id = "price-alert-email-" + suffix;
      label.setAttribute("for", input.id);
    }
    ["first", "last"].forEach(function (part) {
      var nameInput = form.querySelector('input[name="' + (part === "first" ? "firstName" : "lastName") + '"]');
      var nameLabel = nameInput && nameInput.previousElementSibling;
      if (nameInput && nameLabel) {
        nameInput.id = "price-alert-name-" + suffix + "-" + part;
        nameLabel.setAttribute("for", nameInput.id);
      }
    });
    var targetInput = form.querySelector('input[name="target"]');
    var targetLabel = form.querySelector('[data-alert-target] label');
    if (targetInput && targetLabel) {
      targetInput.id = "price-alert-target-" + suffix;
      targetLabel.setAttribute("for", targetInput.id);
    }
    return form;
  }

  function formatPrice(value, currency) {
    var amount = Number(value);
    if (!Number.isFinite(amount) || !currency) return "";
    try {
      return new Intl.NumberFormat("en", {
        style: "currency",
        currency: String(currency).toUpperCase(),
        maximumFractionDigits: amount % 1 === 0 ? 0 : 2
      }).format(amount);
    } catch (error) { return ""; }
  }

  function formatSnapshotTime(value) {
    var date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC"
      }).format(date) + " UTC";
    } catch (error) { return ""; }
  }

  function formatSnapshotDay(value) {
    var date = new Date(String(value) + "T00:00:00Z");
    if (!Number.isFinite(date.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(date);
    } catch (error) { return ""; }
  }

  // A chart for one site. X is real time, so uneven spacing shows as uneven
  // spacing. Daily checks more than 3 days apart are drawn as a break, never
  // joined (a missing check is not a price). Change-only series hold the last
  // listed price flat until the next recorded change. No point is invented.
  // Returns {svg, min, max} so the caller can label the axes in plain HTML.
  function sparkline(points, currency, daily) {
    var series = (Array.isArray(points) ? points : []).filter(function (point) {
      return Number.isFinite(Number(point && point.price)) && Number.isFinite(new Date(point.observedAt).getTime());
    });
    if (series.length < 2) return null;
    var times = series.map(function (point) { return new Date(point.observedAt).getTime(); });
    var prices = series.map(function (point) { return Number(point.price); });
    var min = Math.min.apply(Math, prices);
    var max = Math.max.apply(Math, prices);
    var t0 = times[0];
    var tSpan = times[times.length - 1] - t0;
    if (!(tSpan > 0)) return null;
    var width = 320;
    var height = 112;
    var pad = 10;
    function px(t) { return 8 + (width - 16) * (t - t0) / tSpan; }
    function py(v) { return max > min ? pad + (height - 2 * pad) * (1 - (v - min) / (max - min)) : height / 2; }
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "price-history-spark price-chart");
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Listed-price snapshots between " + (formatPrice(min, currency) || min) + " and " + (formatPrice(max, currency) || max) + ".");
    [pad, height - pad].forEach(function (gy, i) {
      if (i === 1 && !(max > min)) return;
      var grid = document.createElementNS(ns, "line");
      grid.setAttribute("class", "price-chart-grid");
      grid.setAttribute("x1", "8"); grid.setAttribute("x2", String(width - 8));
      grid.setAttribute("y1", String(gy)); grid.setAttribute("y2", String(gy));
      svg.appendChild(grid);
    });
    var runs = [];
    var run = [];
    series.forEach(function (point, i) {
      if (daily && run.length && times[i] - times[i - 1] > 3 * 86400000) { runs.push(run); run = []; }
      if (!daily && run.length) run.push([px(times[i]), run[run.length - 1][1]]);
      run.push([px(times[i]), py(prices[i])]);
    });
    runs.push(run);
    runs.forEach(function (r) {
      if (r.length < 2) return;
      var line = document.createElementNS(ns, "polyline");
      line.setAttribute("class", "price-history-spark-line");
      line.setAttribute("fill", "none");
      line.setAttribute("stroke-linejoin", "round");
      line.setAttribute("points", r.map(function (pair) { return pair[0].toFixed(1) + "," + pair[1].toFixed(1); }).join(" "));
      svg.appendChild(line);
    });
    var step = Math.max(1, Math.ceil(series.length / 60));
    series.forEach(function (point, i) {
      if (i === series.length - 1 || i % step) return;
      var c = document.createElementNS(ns, "circle");
      c.setAttribute("class", "price-chart-point");
      c.setAttribute("cx", px(times[i]).toFixed(1)); c.setAttribute("cy", py(prices[i]).toFixed(1)); c.setAttribute("r", "2");
      svg.appendChild(c);
    });
    var dot = document.createElementNS(ns, "circle");
    dot.setAttribute("class", "price-history-spark-dot");
    dot.setAttribute("cx", px(times[times.length - 1]).toFixed(1));
    dot.setAttribute("cy", py(prices[prices.length - 1]).toFixed(1));
    dot.setAttribute("r", "4");
    svg.appendChild(dot);
    return { svg: svg, min: min, max: max };
  }

  function appendText(parent, tag, value, className) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value;
    parent.appendChild(node);
    return node;
  }

  // The optional target is offered only once the panel knows which currency
  // the show's prices are in, so the number means what the visitor sees.
  function offerTarget(form, data) {
    var box = form && form.querySelector("[data-alert-target]");
    if (!box) return;
    var providers = Array.isArray(data && data.providers) ? data.providers : [];
    var currencies = providers.map(function (s) { return String(s && s.currency || "").toUpperCase(); }).filter(function (c) { return /^[A-Z]{3}$/.test(c); });
    var first = currencies[0];
    if (!first || currencies.some(function (c) { return c !== first; })) return;
    form.dataset.targetCurrency = first;
    var tag = box.querySelector("[data-alert-target-currency]");
    if (tag) tag.textContent = first;
    box.hidden = false;
  }

  // replaceChildren() detaches the sign-up form, which drops focus from the
  // email box if the visitor is already typing. Remember the focused field and
  // caret and restore them once the form is back in the panel.
  function keepFocus(form) {
    var active = document.activeElement;
    if (!form || !active || !form.contains(active)) return function () {};
    var start = null;
    var end = null;
    try { start = active.selectionStart; end = active.selectionEnd; } catch (error) { /* not a text field */ }
    return function () {
      try { active.focus({ preventScroll: true }); } catch (error) { active.focus(); }
      if (start !== null) { try { active.setSelectionRange(start, end); } catch (error) { /* ignore */ } }
    };
  }

  function renderPriceHistory(panel, wrap, data) {
    var interest = panel.querySelector("form[data-price-alert-interest]");
    var restoreFocus = keepFocus(interest);
    offerTarget(interest, data);
    panel.replaceChildren();
    var rendered = 0;
    (Array.isArray(data && data.providers) ? data.providers : []).forEach(function (series) {
      var points = Array.isArray(series && series.points) ? series.points : [];
      if (points.length < 2) return;
      var block = document.createElement("div");
      block.className = "price-history-provider";
      // StubHub's listed price is before fees (functions/_price-wording.js).
      var seller = String(series.provider || "Provider");
      appendText(block, "h5", /stubhub/i.test(seller) ? seller + " (before fees)" : seller, "price-history-provider-name");
      var first = points[0];
      var last = points[points.length - 1];
      var latest = formatPrice(last.price, series.currency);
      var daily = series.basis === "daily";
      var firstAt = daily ? formatSnapshotDay(first.observedAt) : formatSnapshotTime(first.observedAt);
      var lastAt = daily ? formatSnapshotDay(last.observedAt) : formatSnapshotTime(last.observedAt);
      var counts = daily
        ? points.length + " daily checks, " + Number(series.priceChanges || 0) + " price changes"
        : points.length + " price changes";
      var chart = sparkline(points, series.currency, daily);
      if (chart) {
        var fig = document.createElement("div");
        fig.className = "price-chart-figure";
        var plot = document.createElement("div");
        plot.className = "price-chart-plot";
        appendText(plot, "span", formatPrice(chart.max, series.currency), "price-chart-y price-chart-y--hi");
        plot.appendChild(chart.svg);
        appendText(plot, "span", formatPrice(chart.min, series.currency), "price-chart-y price-chart-y--lo");
        fig.appendChild(plot);
        var axis = document.createElement("div");
        axis.className = "price-chart-axis";
        appendText(axis, "span", daily ? formatSnapshotDay(first.observedAt) : formatSnapshotTime(first.observedAt).replace(/, \d+:\d+.*$/, ""));
        appendText(axis, "span", daily ? formatSnapshotDay(last.observedAt) : formatSnapshotTime(last.observedAt).replace(/, \d+:\d+.*$/, ""));
        fig.appendChild(axis);
        block.appendChild(fig);
      }
      appendText(block, "p", latest && firstAt && lastAt
        ? counts + " · " + firstAt + " – " + lastAt + ". Latest: " + latest + "."
        : counts + ".", "price-history-caption muted");
      panel.appendChild(block);
      rendered += 1;
    });
    appendText(panel, "p", rendered
      ? String(data && data.framing || "Each ticket site's listed price when it was checked. Not live availability or your final total.")
      : "There aren't enough price checks for this date to show a history yet.", "disclosure-note");
    if (interest) {
      interest.hidden = false;
      panel.appendChild(interest);
      restoreFocus();
    }
  }

  document.addEventListener("click", function (event) {
    var toggle = event.target && event.target.closest ? event.target.closest("[data-price-history-toggle]") : null;
    if (!toggle) return;
    var wrap = toggle.closest("[data-price-history]");
    var panel = wrap && wrap.querySelector("[data-price-history-panel]");
    if (!wrap || !panel) return;
    var expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    panel.hidden = expanded;
    toggle.textContent = expanded ? "Show price snapshot history" : "Hide price snapshot history";
    if (expanded || wrap.dataset.priceHistoryLoaded === "true") return;
    if (window.ttcAnalytics) window.ttcAnalytics.send("event_expand", {
      artistSlug: String(wrap.dataset.priceHistoryArtist || ""),
      showId: String(wrap.dataset.priceHistory || ""),
      panel: "price_history"
    });
    wrap.dataset.priceHistoryLoaded = "true";
    var interest = ensureInterestForm(panel, wrap);
    panel.replaceChildren();
    appendText(panel, "p", "Loading recent snapshots…", "disclosure-note");
    if (interest) {
      interest.hidden = true;
      panel.appendChild(interest);
    }
    fetch("/api/price-history?showId=" + encodeURIComponent(String(wrap.dataset.priceHistory || "")), { headers: { Accept: "application/json" } })
      .then(function (response) { if (!response.ok) throw new Error("history_unavailable"); return response.json(); })
      .then(function (data) { renderPriceHistory(panel, wrap, data); })
      .catch(function () {
        var restoreFocus = keepFocus(interest);
        panel.replaceChildren();
        appendText(panel, "p", "Price history isn't available right now.", "disclosure-note");
        if (interest) {
          interest.hidden = false;
          panel.appendChild(interest);
          restoreFocus();
        }
        wrap.dataset.priceHistoryLoaded = "";
      });
  });

  // "Email me if it drops": opens the same panel (which holds the sign-up
  // form) and puts the cursor in the email box, so the ask is one tap away
  // instead of behind "Show price history".
  document.addEventListener("click", function (event) {
    var button = event.target && event.target.closest ? event.target.closest("[data-price-history-alert]") : null;
    if (!button) return;
    var wrap = button.closest("[data-price-history]");
    var toggle = wrap && wrap.querySelector("[data-price-history-toggle]");
    if (!toggle) return;
    if (toggle.getAttribute("aria-expanded") !== "true") toggle.click();
    var form = wrap.querySelector("form[data-price-alert-interest]");
    if (!form) return;
    form.hidden = false;
    var email = form.querySelector('input[name="email"]');
    if (email) {
      try { email.focus({ preventScroll: false }); } catch (error) { email.focus(); }
    }
    if (window.ttcAnalytics) window.ttcAnalytics.send("event_expand", {
      artistSlug: String(wrap.dataset.priceHistoryArtist || ""),
      showId: String(wrap.dataset.priceHistory || ""),
      panel: "price_alert_button"
    });
  });

  document.addEventListener("submit", function (event) {
    var form = event.target && event.target.closest ? event.target.closest("form[data-price-alert-interest]") : null;
    if (!form) return;
    event.preventDefault();
    if (form.dataset.submitting === "true") return;
    var status = form.querySelector("[data-alert-interest-status]");
    var email = String((form.querySelector('input[name="email"]') || {}).value || "").trim();
    var website = String((form.querySelector('input[name="website"]') || {}).value || "").trim();
    if (website) return;
    if (!email) { if (status) status.textContent = "Enter your email address first."; return; }
    form.dataset.submitting = "true";
    if (status) status.textContent = "Sending…";
    var submit = form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    fetch("/api/price-alert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email,
        website: website,
        artistSlug: String(form.dataset.priceAlertInterest || ""),
        eventId: String(form.dataset.eventId || ""),
        firstName: String((form.querySelector('input[name="firstName"]') || {}).value || "").trim(),
        lastName: String((form.querySelector('input[name="lastName"]') || {}).value || "").trim(),
        target: String((form.querySelector('input[name="target"]') || {}).value || "").trim(),
        targetCurrency: String(form.dataset.targetCurrency || ""),
        sourcePath: window.location.pathname
      })
    }).then(function (response) { return response.json().then(function (data) { return { ok: response.ok && data && data.ok, data: data || {} }; }); })
      .then(function (result) {
        if (!result.ok) {
          if (status && result.data.status === "invalid_target") status.textContent = "That target price didn't look right. Enter a whole number, or leave it blank.";
          else if (status && result.data.status === "rate_limited") status.textContent = "Too many attempts just now. Please try again in a few minutes.";
          if (status && (result.data.status === "invalid_target" || result.data.status === "rate_limited")) {
            form.dataset.submitting = "";
            if (submit) submit.disabled = false;
            return;
          }
          throw new Error("signup_failed");
        }
        if (status) status.textContent = result.data.emailSent ? "Check your inbox for a link to confirm. Nothing is sent until you do." : "Request noted, but price emails aren't switched on yet.";
        var input = form.querySelector('input[name="email"]');
        if (input) input.value = "";
      }).catch(function () {
        if (status) status.textContent = "That couldn't be recorded just now — please try again later.";
        form.dataset.submitting = "";
        if (submit) submit.disabled = false;
      });
  });

})();
