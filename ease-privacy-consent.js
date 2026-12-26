/* Ease Consultancy privacy notice and essential-storage choices. */
(() => {
  "use strict";
  if (window.__EASE_PRIVACY_CHOICES_INITIALIZED__) return;
  window.__EASE_PRIVACY_CHOICES_INITIALIZED__ = true;
  const STORAGE_KEY = ["ease", "privacy", "choice"].join("-");
  let savedChoice = "";
  try { savedChoice = window.localStorage.getItem(STORAGE_KEY) || ""; } catch (_) {}

  const style = document.createElement("style");
  style.id = "ease-privacy-consent-style";
  style.textContent = [
    "#ease-privacy-launcher{position:fixed;left:18px;right:auto;bottom:18px;z-index:100020;border:1px solid #b9a16e;border-radius:999px;padding:10px 15px;min-height:42px;background:#183b2a;color:#fff;font:700 13px/1.2 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.22);cursor:pointer}",
    "#ease-privacy-launcher:focus-visible,#ease-privacy-banner button:focus-visible,#ease-privacy-banner a:focus-visible{outline:3px solid #d4b46d;outline-offset:3px}",
    "#ease-privacy-banner{position:fixed;z-index:100030;left:18px;right:auto;bottom:72px;width:min(560px,calc(100% - 36px));margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center;padding:18px 20px;color:#202a23;background:#fffdf8;border:1px solid #b9a16e;border-radius:18px;box-shadow:0 18px 55px rgba(0,0,0,.24);font:14px/1.55 system-ui,sans-serif;pointer-events:none}",
    "#ease-privacy-banner[hidden]{display:none!important}",
    "body.ease-privacy-open #ease-contact-cta{display:none!important;pointer-events:none!important}",
    "",
    "#ease-privacy-banner h2{margin:0 0 5px;color:#203d2d;font-size:16px;line-height:1.3}",
    "#ease-privacy-banner p{margin:0;color:#46534a;font-size:13px}",
    "#ease-privacy-banner .ease-privacy-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}",
    "#ease-privacy-banner button,#ease-privacy-banner a{display:inline-flex;min-height:40px;align-items:center;justify-content:center;padding:8px 12px;border:1px solid #315b45;border-radius:9px;background:#244b39;color:#fff;font:700 12px/1.2 system-ui,sans-serif;text-decoration:none;cursor:pointer;white-space:nowrap;pointer-events:auto}",
    "#ease-privacy-banner a{background:transparent;color:#244b39}",
    "#ease-privacy-banner .ease-privacy-kicker{display:inline-block;margin:0 0 5px;color:#795d28;font-size:10px;font-weight:800;letter-spacing:.11em;text-transform:uppercase}",
    "body.dark #ease-privacy-banner,body.midnight #ease-privacy-banner,body.theme-midnight #ease-privacy-banner{color:#f2f4ee;background:#17231c;border-color:#687d6b}",
    "body.dark #ease-privacy-banner h2,body.midnight #ease-privacy-banner h2,body.theme-midnight #ease-privacy-banner h2{color:#f5f2e8}",
    "body.dark #ease-privacy-banner p,body.midnight #ease-privacy-banner p,body.theme-midnight #ease-privacy-banner p{color:#d0d9d0}",
    "body.dark #ease-privacy-banner .ease-privacy-kicker,body.midnight #ease-privacy-banner .ease-privacy-kicker,body.theme-midnight #ease-privacy-banner .ease-privacy-kicker{color:#f0d28d!important}",
    "body.dark #ease-privacy-banner a,body.midnight #ease-privacy-banner a,body.theme-midnight #ease-privacy-banner a{color:#edf2e9;border-color:#9eae9f}",
    "body.dark #ease-privacy-launcher,body.midnight #ease-privacy-launcher,body.theme-midnight #ease-privacy-launcher{background:#294737;border-color:#7c987f}",
    "@media(max-width:640px){#ease-privacy-banner{left:10px;right:10px;bottom:72px;width:auto;max-height:min(48vh,340px);overflow-y:auto;grid-template-columns:1fr;gap:10px;padding:14px}#ease-privacy-banner .ease-privacy-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#ease-privacy-banner button,#ease-privacy-banner a{width:100%;min-height:42px;padding:8px 9px;white-space:normal}#ease-privacy-launcher{left:12px;right:auto;bottom:12px}}",
    "@media(prefers-reduced-motion:reduce){#ease-privacy-banner,#ease-privacy-launcher{scroll-behavior:auto}}"
  ].join("\n");
  document.head.appendChild(style);

  const launcher = document.createElement("button");
  launcher.type = "button";
  launcher.id = "ease-privacy-launcher";
  launcher.textContent = "Privacy choices";
  launcher.setAttribute("aria-controls", "ease-privacy-banner");
  launcher.setAttribute("aria-expanded", "false");

  const banner = document.createElement("aside");
  banner.id = "ease-privacy-banner";
  banner.hidden = true;
  banner.setAttribute("role", "region");
  banner.setAttribute("aria-label", "Privacy and browser storage choices");
  banner.innerHTML = "<div><span class='ease-privacy-kicker'>Your privacy</span><h2>Privacy &amp; cookie choices</h2><p>This website uses browser storage to remember your theme and selected website language, plus certain session features. Your language choice stays on this device. Cloudflare Web Analytics is cookieless. No advertising or cross-site tracking cookies are currently enabled. Choosing “Essential only” saves this preference on this device; it does not enable optional tracking.</p></div><div class='ease-privacy-actions'><button type='button' data-ease-privacy-essential>Essential only</button><a href='/privacy-policy.html'>Privacy policy</a></div>";

  const closeBanner = () => {
    banner.hidden = true;
    document.body.classList.remove("ease-privacy-open");
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  };
  const openBanner = (focusFirstAction = true) => {
    banner.hidden = false;
    document.body.classList.add("ease-privacy-open");
    launcher.setAttribute("aria-expanded", "true");
    const accept = banner.querySelector("[data-ease-privacy-essential]");
    if (focusFirstAction && accept) accept.focus();
  };
  banner.querySelector("[data-ease-privacy-essential]").addEventListener("click", () => {
    try { window.localStorage.setItem(STORAGE_KEY, "essential-only"); } catch (_) {}
    closeBanner();
  });
  launcher.addEventListener("click", () => {
    if (banner.hidden) openBanner();
    else closeBanner();
  });
  document.body.append(launcher, banner);
  if (!savedChoice) openBanner(false);
})();
