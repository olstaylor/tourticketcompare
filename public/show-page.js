/* Show page (Dec 2026 design). Everything works without this file: it slides the
   30-day marker into place and, on phones, keeps the price and its button in
   reach after the top of the page has scrolled away. */
(function () {
  "use strict";
  var page = document.querySelector("[data-show-page]");
  if (!page) return;

  var track = page.querySelector("[data-price-gauge] .gauge-track");
  if (track) {
    track.classList.add("wait");
    window.setTimeout(function () { track.classList.remove("wait"); }, 350);
  }

  var card = page.querySelector(".show-price");
  var hero = card && card.querySelector("a.provider-cta-hero");
  if (!hero || !("IntersectionObserver" in window)) return;
  var price = card.querySelector(".cheap-price");
  var seller = card.querySelector(".cheap-price + p strong");

  // The same link, with the same tracking attributes, as the button at the top.
  var bar = document.createElement("div");
  bar.className = "show-bar";
  bar.setAttribute("aria-hidden", "true");
  var words = document.createElement("span");
  var amount = document.createElement("b");
  amount.textContent = price ? price.textContent : "";
  var name = document.createElement("small");
  var basis = card.querySelector(".cheap-basis");
  name.textContent = (seller ? seller.textContent : "") + (basis ? ", " + basis.textContent.split(".")[0].replace(/^./, function (letter) { return letter.toLowerCase(); }) : "");
  words.appendChild(amount);
  words.appendChild(name);
  var button = hero.cloneNode(true);
  button.removeAttribute("id");
  button.tabIndex = -1;
  var label = button.querySelector(".provider-cta-name");
  if (label) label.textContent = "View tickets";
  bar.appendChild(words);
  bar.appendChild(button);
  page.appendChild(bar);

  // A pointer shortcut only: keyboard and screen-reader visitors have the
  // original button and the seller list, so the copy is kept out of their way.
  new IntersectionObserver(function (entries) {
    var entry = entries[entries.length - 1];
    bar.classList.toggle("on", !entry.isIntersecting && entry.boundingClientRect.top < 80);
  }, { rootMargin: "-60px 0px 0px" }).observe(hero);
})();
