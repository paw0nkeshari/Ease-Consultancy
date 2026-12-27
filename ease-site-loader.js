/* From Uiverse.io by JkHuger — independent, site-wide Ease Consultancy globe loader. */
(() => {
  "use strict";
  if (window.__EASE_GLOBE_LOADER_INITIALIZED__) return;
  window.__EASE_GLOBE_LOADER_INITIALIZED__ = true;

  const showLoader = () => {
    if (!document.body || document.getElementById("ease-site-loader")) return;
    const overlay = document.createElement("div");
    overlay.id = "ease-site-loader";
    overlay.className = "ease-site-loader";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");
    overlay.setAttribute("aria-label", "Loading Ease Consultancy");

    const stripes = Array.from({ length: 16 }, () => "<span></span>").join("");
    overlay.innerHTML =
      '<span class="ease-loader-sr">Loading Ease Consultancy</span>' +
      '<div class="ease-loader-section-center" aria-hidden="true">' +
        '<div class="ease-loader-section-path">' +
          '<div class="ease-loader-globe">' +
            '<div class="ease-loader-wrapper">' + stripes + '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    const startedAt = Date.now();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      const reducedMotion = window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const minimumVisibleMs = reducedMotion ? 200 : 650;
      const remaining = Math.max(0, minimumVisibleMs - (Date.now() - startedAt));
      window.setTimeout(() => {
        overlay.classList.add("is-leaving");
        window.setTimeout(() => {
          if (overlay.isConnected) overlay.remove();
        }, 360);
      }, remaining);
    };

    if (document.readyState === "complete") finish();
    else window.addEventListener("load", finish, { once: true });
    window.setTimeout(finish, 10000);
    window.addEventListener("pageshow", event => {
      if (event.persisted && overlay.isConnected) overlay.remove();
    }, { once: true });
  };

  if (document.body) showLoader();
  else document.addEventListener("DOMContentLoaded", showLoader, { once: true });
})();
