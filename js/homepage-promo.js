/* Homepage promotion pop-up. Homepage only, dismissed per browser session,
   and expires on its own. No tracking, no third-party requests on load. */
(function (g, d) {
  "use strict";
  var PROMO = {
    id: "homepage-ion-new-year-2027",
    paths: ["/", "/index.html"],
    startDateTime: "2026-12-30T00:00:00-08:00",
    endDateTime: "2027-01-04T00:00:00-08:00", /* exclusive: last day is January 3, Pacific */
    href: "https://ionpeptide.com?ref=mikeyb7189",
    cta: "Shop Early & Save",
    label: "Advertisement: ION Early New Year's Sale",
    imageSrc: "/assets/promos/ion-new-year-2027.webp",
    imageWidth: 1226,
    imageHeight: 1283,
    imageAlt: "Ad. ION Early New Year's Sale. Start early, save big. 40% off sitewide. ION Elite Pass MIKEYB7189: save 17% more. Plus 5% ACH: save more.",
    disclosures: [
      "Laboratory research materials only. Not for human or animal consumption.",
      "Protokol X may earn a commission from qualifying purchases."
    ]
  };
  var KEY = "px_home_promo_dismissed_" + PROMO.id;

  function isHomepage() {
    return PROMO.paths.indexOf(String(g.location.pathname || "/").toLowerCase()) !== -1;
  }
  function isInWindow(now) {
    return now >= new Date(PROMO.startDateTime) && now < new Date(PROMO.endDateTime);
  }
  function isDismissed() {
    try { return g.sessionStorage.getItem(KEY) === "true"; } catch (e) { return false; }
  }
  function remember() {
    try { g.sessionStorage.setItem(KEY, "true"); } catch (e) { /* storage unavailable */ }
  }
  function make(tag, className, attrs) {
    var el = d.createElement(tag);
    el.className = className;
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }

  function build() {
    var dialog = make("dialog", "px-home-promo", { "aria-label": PROMO.label, "data-px-home-promo": "" });
    var panel = make("div", "px-home-promo-panel");
    var close = make("button", "px-home-promo-close", { type: "button", "aria-label": "Close promotion" });
    var art = make("div", "px-home-promo-art");
    var image = make("img", "px-home-promo-image", {
      alt: PROMO.imageAlt, width: PROMO.imageWidth, height: PROMO.imageHeight
    });
    var cta = make("a", "px-home-promo-cta", {
      href: PROMO.href, target: "_blank", rel: "noopener sponsored",
      "aria-label": PROMO.cta, "aria-describedby": "px-home-promo-disclosure"
    });
    var disclosure = make("div", "px-home-promo-disclosure", { id: "px-home-promo-disclosure" });

    close.textContent = "\u00d7";
    PROMO.disclosures.forEach(function (text) {
      var p = d.createElement("p");
      p.textContent = text;
      disclosure.appendChild(p);
    });
    art.append(image, cta);
    panel.append(close, art, disclosure);
    dialog.appendChild(panel);

    close.addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    /* Fires for the button, the backdrop and Escape alike. */
    dialog.addEventListener("close", function () {
      remember();
      d.documentElement.classList.remove("px-home-promo-open");
      dialog.remove();
    });
    /* Open only once the artwork is ready, so a failed image never leaves an empty box. */
    image.addEventListener("load", function () {
      d.body.appendChild(dialog);
      d.documentElement.classList.add("px-home-promo-open");
      dialog.showModal();
      close.focus();
    }, { once: true });
    image.src = PROMO.imageSrc;
  }

  function initialize(options) {
    var now = options && options.now instanceof Date ? options.now : new Date();
    if (!d.body || typeof g.HTMLDialogElement !== "function") return false;
    if (!isHomepage() || !isInWindow(now) || isDismissed()) return false;
    build();
    return true;
  }

  g.ProtocolXHomepagePromo = { config: PROMO, initialize: initialize, isInWindow: isInWindow };
  if (d.readyState === "loading") {
    d.addEventListener("DOMContentLoaded", function () { initialize(); }, { once: true });
  } else {
    initialize();
  }
}(window, document));
