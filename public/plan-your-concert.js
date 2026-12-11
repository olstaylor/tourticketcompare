// Measures the "Plan your concert" section: one view beacon when at least half
// of a module has been on screen for a second, and one click beacon per
// activation. Beacons go through the existing analytics sender; hotel links do
// not touch /api/out. Without the sender (or without IntersectionObserver)
// nothing is recorded and the links still work.
(function () {
  "use strict";
  function send(name, meta) {
    try {
      if (window.ttcAnalytics && typeof window.ttcAnalytics.send === "function") window.ttcAnalytics.send(name, meta);
    } catch (error) {}
  }
  var modules = Array.prototype.slice.call(document.querySelectorAll("[data-plan-module]"));
  if (!modules.length) return;
  function metaFor(el) {
    var link = el.querySelector("[data-plan-link]") || el;
    return {
      planModule: String(el.getAttribute("data-plan-module") || ""),
      artistSlug: String(link.getAttribute("data-plan-artist") || ""),
      eventId: String(link.getAttribute("data-plan-event") || "")
    };
  }
  if (typeof window.IntersectionObserver === "function") {
    var timers = new Map();
    var seen = new Set();
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var el = entry.target;
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) {
          if (timers.has(el)) window.clearTimeout(timers.get(el));
          timers.delete(el);
          return;
        }
        if (timers.has(el) || seen.has(el)) return;
        timers.set(el, window.setTimeout(function () {
          timers.delete(el);
          seen.add(el);
          send("plan_module_view", metaFor(el));
          observer.unobserve(el);
        }, 1000));
      });
    }, { threshold: [0.5] });
    modules.forEach(function (el) { observer.observe(el); });
  }
  function onActivate(event) {
    var link = event.target && event.target.closest ? event.target.closest("a[data-plan-link]") : null;
    if (!link) return;
    var host = link.closest("[data-plan-module]") || link;
    send("plan_module_click", metaFor(host));
  }
  document.addEventListener("click", onActivate);
  document.addEventListener("auxclick", onActivate);
})();
