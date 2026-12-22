/* Shared Ease Consultancy heading search for the navigation and homepage search box. */
(() => {
  "use strict";

  if (window.__EASE_NAV_SEARCH_INITIALIZED__) return;
  window.__EASE_NAV_SEARCH_INITIALIZED__ = true;

  // Accessible landmarks, skip navigation and consistent heading hierarchy.
  // This preserves the existing visual heading styles while exposing the correct
  // semantic level to assistive technology.
  const enhancePageAccessibility = () => {
    const main = document.querySelector("main, [role=\"main\"]");
    if (main) {
      if (!main.id) {
        main.id = document.getElementById("main-content") ? "ease-primary-main" : "main-content";
      }
      if (!document.querySelector(".ease-skip-link")) {
        const skip = document.createElement("a");
        skip.className = "ease-skip-link";
        skip.href = "#" + main.id;
        skip.textContent = "Skip to main content";
        document.body.insertBefore(skip, document.body.firstChild);
      }
    }

    document.querySelectorAll(".topbar, div.top").forEach((element, index) => {
      if (!element.hasAttribute("role")) element.setAttribute("role", "region");
      if (!element.hasAttribute("aria-label")) {
        element.setAttribute("aria-label", index === 0 ? "Site information" : "Page information");
      }
    });

    document.querySelectorAll("nav.navbar").forEach(element => {
      if (!element.hasAttribute("aria-label") && !element.hasAttribute("aria-labelledby")) {
        element.setAttribute("aria-label", "Primary navigation");
      }
    });
    document.querySelectorAll("nav.calculator-category-nav, .calculator-category-nav").forEach(element => {
      if (!element.hasAttribute("role")) element.setAttribute("role", "navigation");
      if (!element.hasAttribute("aria-label") && !element.hasAttribute("aria-labelledby")) {
        element.setAttribute("aria-label", "Calculator tools navigation");
      }
    });
    document.querySelectorAll(".breadcrumb").forEach(element => {
      if (!element.hasAttribute("role")) element.setAttribute("role", "navigation");
      if (!element.hasAttribute("aria-label") && !element.hasAttribute("aria-labelledby")) {
        element.setAttribute("aria-label", "Breadcrumb");
      }
    });
    document.querySelectorAll("footer nav").forEach(element => {
      if (!element.hasAttribute("aria-label") && !element.hasAttribute("aria-labelledby")) {
        element.setAttribute("aria-label", "Footer navigation");
      }
    });

    const quickContact = document.getElementById("ease-contact-cta");
    if (quickContact) {
      if (!quickContact.hasAttribute("role")) quickContact.setAttribute("role", "region");
      if (!quickContact.hasAttribute("aria-label")) quickContact.setAttribute("aria-label", "Quick contact options");
    }

    const calculatorIntro = document.getElementById("suite");
    if (calculatorIntro) {
      const heading = calculatorIntro.querySelector("h1, h2");
      if (heading) {
        if (!heading.id) heading.id = "calculator-overview-heading";
        if (!calculatorIntro.hasAttribute("aria-labelledby")) calculatorIntro.setAttribute("aria-labelledby", heading.id);
      } else if (!calculatorIntro.hasAttribute("aria-label")) {
        calculatorIntro.setAttribute("aria-label", "Finance calculator overview");
      }
    }

    const assistant = document.getElementById("ease-ai-assistant");
    if (assistant) {
      if (!assistant.hasAttribute("role")) assistant.setAttribute("role", "region");
      if (!assistant.hasAttribute("aria-label")) assistant.setAttribute("aria-label", "Ease AI assistant");
    }

    let previousLevel = 0;
    document.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach(heading => {
      const nativeLevel = Number(heading.tagName.slice(1));
      let effectiveLevel = nativeLevel;
      if (previousLevel > 0 && nativeLevel > previousLevel + 1) {
        effectiveLevel = previousLevel + 1;
        heading.setAttribute("role", "heading");
        heading.setAttribute("aria-level", String(effectiveLevel));
      }
      previousLevel = effectiveLevel;
    });
  };

  enhancePageAccessibility();

  // Standardise primary navigation links on every page using the shared controller.
  // Keep document submission, heading search and theme controls in their existing positions.
  const normalizePrimaryNavigation = () => {
    const nav = document.querySelector("nav.navbar");
    const navLinks = nav && nav.querySelector(".nav-links");
    if (!nav || !navLinks) return;

    nav.setAttribute("aria-label", "Primary navigation");
    const items = [
      { key: "home", label: "Home", href: "index.html" },
      { key: "services", label: "Services", href: "services.html" },
      { key: "calculator", label: "Calculator", href: "finance.html" },
      { key: "about", label: "About Us", href: "about.html" },
      { key: "updates", label: "Business Updates", href: "updates.html" }
    ];
    const isList = /^(UL|OL)$/i.test(navLinks.tagName);
    const records = new Map();

    const identifyLink = link => {
      const label = String(link.textContent || "")
        .replace(/\s+/g, " ")
        .trim()
        .toLocaleLowerCase("en-IN");
      let pathname = "";
      const rawHref = String(link.getAttribute("href") || "").trim();
      try {
        pathname = decodeURIComponent(new URL(rawHref, window.location.href).pathname)
          .replace(/^\/+/, "")
          .toLocaleLowerCase("en-IN");
      } catch (_) {
        pathname = rawHref.split(/[?#]/, 1)[0].replace(/^\/+/, "").toLocaleLowerCase("en-IN");
      }
      return items.find(item =>
        label === item.label.toLocaleLowerCase("en-IN") ||
        pathname === item.href.toLocaleLowerCase("en-IN") ||
        (item.key === "home" && pathname === "")
      ) || null;
    };

    [...navLinks.children].forEach(node => {
      if (node.matches(".ease-submit-documents-item, .ease-nav-search-item") ||
          node.querySelector(".ease-submit-documents-item, .ease-nav-search-item")) return;

      const link = node.matches("a") ? node : node.querySelector(":scope > a");
      if (!link) return;

      const item = identifyLink(link);
      const nodeToKeep = node.tagName.toLowerCase() === "li" && link.parentElement === node
        ? node
        : link;
      if (!item || records.has(item.key)) {
        nodeToKeep.remove();
        return;
      }

      link.textContent = item.label;
      link.setAttribute("href", item.href);
      records.set(item.key, { node: nodeToKeep, link });
    });

    items.forEach(item => {
      if (records.has(item.key)) return;
      const link = document.createElement("a");
      link.href = item.href;
      link.textContent = item.label;
      const node = isList ? document.createElement("li") : link;
      if (isList) node.appendChild(link);
      records.set(item.key, { node, link });
    });

    const supportStart = [...navLinks.children].find(node =>
      node.matches(".ease-submit-documents-item, .ease-nav-search-item") ||
      node.querySelector(".ease-submit-documents-item, .ease-nav-search-item, .mode-toggle")
    ) || null;

    items.forEach(item => {
      const record = records.get(item.key);
      navLinks.insertBefore(record.node, supportStart);
    });

    let currentFile = window.location.pathname.split("/").pop() || "index.html";
    try { currentFile = decodeURIComponent(currentFile); } catch (_) {}
    currentFile = currentFile.toLocaleLowerCase("en-IN");
    const activeKey = currentFile === "" || currentFile === "index.html" ? "home"
      : currentFile === "services.html" ? "services"
      : currentFile === "finance.html" ? "calculator"
      : currentFile === "about.html" ? "about"
      : currentFile === "updates.html" ? "updates"
      : "services";

    items.forEach(item => {
      const link = records.get(item.key).link;
      const active = item.key === activeKey;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  };

  normalizePrimaryNavigation();

  const source = Array.isArray(window.EASE_HEADING_INDEX) ? window.EASE_HEADING_INDEX : [];
  const pageTitles = window.EASE_HEADING_TITLES || {};
  const normalize = value => String(value || "")
    .toLocaleLowerCase("en-IN")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

  // Common Hindi terms map to the English headings currently published on the website.
  const aliases = [
    ["इनकम टैक्स", "income tax"], ["बहीखाता", "bookkeeping"], ["हिसाब किताब", "accounting bookkeeping"],
    ["लेखा", "accounting"], ["जीएसटी", "gst"], ["टैक्स", "tax"], ["आयकर", "income tax"],
    ["लोन", "loan"], ["ऋण", "loan"], ["कर्ज", "loan"], ["ऑडिट", "audit"], ["लेखापरीक्षा", "audit"],
    ["कंपनी", "company"], ["एलएलपी", "llp"], ["रिटर्न", "return"], ["वेतन", "salary"],
    ["सैलरी", "salary"], ["पेरोल", "payroll"], ["स्टार्टअप", "startup"], ["वित्त", "finance"],
    ["पीएफ", "pf"], ["ईएसआईसी", "esic"], ["टीडीएस", "tds"], ["एमसीए", "mca"],
    ["डीएससी", "dsc"], ["ब्याज", "interest"], ["किस्त", "emi"]
  ];

  const expandAliases = value => {
    let query = String(value || "").toLocaleLowerCase("en-IN");
    for (const [sourceTerm, replacement] of aliases) {
      query = query.split(sourceTerm).join(replacement);
    }
    return query;
  };

  const index = source
    .filter(item => item && typeof item.heading === "string" && typeof item.href === "string" && item.href)
    .map(item => ({ ...item, _normalHeading: normalize(item.heading) }))
    .filter(item => item._normalHeading);

  const findMatches = rawQuery => {
    const normalized = normalize(expandAliases(rawQuery));
    const tokens = normalized.split(/\s+/).filter(Boolean);

    if (!tokens.length) return { reason: "characters", normalized, matches: [] };
    if (normalized.length < 2) return { reason: "short", normalized, matches: [] };
    if (!index.length) return { reason: "index", normalized, matches: [] };

    const matches = index
      .filter(item => tokens.every(token => item._normalHeading.includes(token)))
      .map(item => {
        const heading = item._normalHeading;
        const score = heading === normalized ? 0 : heading.startsWith(normalized) ? 1 : 2;
        return { item, score };
      });

    matches.sort((a, b) =>
      a.score - b.score ||
      a.item.heading.localeCompare(b.item.heading, "en-IN") ||
      a.item.file.localeCompare(b.item.file, "en-IN")
    );
    return { reason: matches.length ? "" : "empty", normalized, matches: matches.map(row => row.item) };
  };

  const statusText = result => {
    if (result.reason === "characters") return "Enter a heading keyword using letters or numbers.";
    if (result.reason === "short") return "Enter at least two letters or numbers to search.";
    if (result.reason === "index") return "Search data could not be loaded. Please refresh the page.";
    if (result.reason === "empty") return "No matching page headings found. Try a shorter or different keyword.";
    return "";
  };

  const createStatusOption = message => {
    const empty = document.createElement("div");
    empty.className = "ease-nav-search-empty";
    empty.setAttribute("role", "option");
    empty.setAttribute("aria-disabled", "true");
    empty.textContent = message;
    return empty;
  };

  const navInput = document.getElementById("easeNavSearchInput");
  const navResults = document.getElementById("easeNavSearchResults");

  if (navInput && navResults && navInput.dataset.easeSearchBound !== "1") {
    navInput.dataset.easeSearchBound = "1";
    navInput.setAttribute("role", "combobox");
    navInput.setAttribute("aria-autocomplete", "list");
    navInput.setAttribute("aria-haspopup", "listbox");
    navInput.setAttribute("aria-controls", navResults.id);
    navInput.setAttribute("aria-expanded", "false");
    navResults.setAttribute("role", "listbox");
    navResults.setAttribute("aria-label", "Website heading search results");
    let activeIndex = -1;

    const getOptions = () => [...navResults.querySelectorAll("a.ease-nav-search-result")];
    const setExpanded = expanded => {
      navInput.setAttribute("aria-expanded", String(expanded));
      navResults.setAttribute("aria-hidden", String(!expanded));
    };
    const close = () => {
      activeIndex = -1;
      navResults.classList.remove("is-visible");
      navResults.replaceChildren();
      navInput.removeAttribute("aria-activedescendant");
      setExpanded(false);
    };
    const setActive = nextIndex => {
      const options = getOptions();
      if (!options.length) return;
      activeIndex = (nextIndex + options.length) % options.length;
      options.forEach((option, indexValue) => {
        const selected = indexValue === activeIndex;
        option.classList.toggle("is-active", selected);
        option.setAttribute("aria-selected", String(selected));
      });
      navInput.setAttribute("aria-activedescendant", options[activeIndex].id);
      options[activeIndex].scrollIntoView({ block: "nearest" });
    };
    const render = () => {
      activeIndex = -1;
      navInput.removeAttribute("aria-activedescendant");
      navResults.replaceChildren();
      const query = navInput.value.trim();
      if (!query) {
        close();
        return;
      }

      const result = findMatches(query);
      if (result.reason) {
        navResults.appendChild(createStatusOption(statusText(result)));
      } else {
        result.matches.slice(0, 15).forEach((item, indexValue) => {
          const pageTitleText = pageTitles[item.file] || item.title || item.file;
          const link = document.createElement("a");
          link.className = "ease-nav-search-result";
          link.href = item.href;
          link.id = "ease-nav-search-option-" + indexValue;
          link.setAttribute("role", "option");
          link.setAttribute("aria-selected", "false");
          link.setAttribute("aria-label", item.heading + " — " + pageTitleText);

          const heading = document.createElement("strong");
          heading.textContent = item.heading;
          const pageTitle = document.createElement("small");
          pageTitle.textContent = pageTitleText;
          link.append(heading, pageTitle);
          navResults.appendChild(link);
        });

        if (result.matches.length > 15) {
          const more = document.createElement("div");
          more.className = "ease-nav-search-empty";
          more.setAttribute("role", "option");
          more.setAttribute("aria-disabled", "true");
          more.textContent = "Showing the first 15 of " + result.matches.length + " matches. Add another keyword to narrow your search.";
          navResults.appendChild(more);
        }
      }

      navResults.classList.add("is-visible");
      setExpanded(true);
    };

    navInput.addEventListener("input", event => {
      if (!event.isComposing) render();
    });
    navInput.addEventListener("compositionend", render);
    navInput.addEventListener("focus", () => {
      if (navInput.value.trim()) render();
    });
    navInput.addEventListener("keydown", event => {
      const options = getOptions();
      if (event.key === "ArrowDown" && options.length) {
        event.preventDefault();
        setActive(activeIndex < 0 ? 0 : activeIndex + 1);
      } else if (event.key === "ArrowUp" && options.length) {
        event.preventDefault();
        setActive(activeIndex < 0 ? options.length - 1 : activeIndex - 1);
      } else if (event.key === "Enter" && options.length) {
        event.preventDefault();
        const target = options[activeIndex >= 0 ? activeIndex : 0];
        window.location.assign(target.href);
      } else if (event.key === "Escape") {
        close();
      }
    });
    document.addEventListener("click", event => {
      if (!event.target.closest(".ease-nav-search-item")) close();
    });
    setExpanded(false);
  }

  // The larger homepage search uses the same index, normalisation and Hindi aliases.
  const homeInput = document.getElementById("siteHeadingSearch");
  const homeResults = document.getElementById("headingSearchResults");
  const homeMeta = document.getElementById("headingSearchMeta");
  const homeClear = document.getElementById("clearHeadingSearch");

  if (homeInput && homeResults && homeMeta && homeClear && homeInput.dataset.easeSearchBound !== "1") {
    homeInput.dataset.easeSearchBound = "1";

    const renderHome = () => {
      const query = homeInput.value.trim();
      homeClear.hidden = !query;
      homeResults.replaceChildren();

      if (!query) {
        homeMeta.textContent = "Search by heading across all available pages.";

        return;
      }

      const result = findMatches(query);
      if (result.reason) {
        homeMeta.textContent = statusText(result);

        return;
      }

      homeMeta.textContent = result.matches.length + " heading match" +
        (result.matches.length === 1 ? "" : "es") + " found across " +
        new Set(result.matches.map(item => item.file)).size + " page(s).";
      result.matches.slice(0, 24).forEach(item => {
        const link = document.createElement("a");
        link.className = "heading-result";
        link.href = item.href;
        link.setAttribute("role", "listitem");
        const copy = document.createElement("span");
        const heading = document.createElement("strong");
        heading.textContent = item.heading;
        const pageTitle = document.createElement("small");
        pageTitle.textContent = item.title;
        copy.append(heading, pageTitle);
        const level = document.createElement("span");
        level.className = "result-level";
        level.textContent = item.level;
        link.append(copy, level);
        homeResults.appendChild(link);
      });
      if (result.matches.length > 24) {
        const more = document.createElement("div");
        more.className = "heading-empty";
        more.textContent = "Showing the first 24 of " + result.matches.length +
          " heading matches. Add another keyword to narrow your search.";
        homeResults.appendChild(more);
      }

    };

    homeInput.addEventListener("input", renderHome);
    homeInput.addEventListener("compositionend", renderHome);
    homeInput.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        homeInput.value = "";
        renderHome();
      } else if (event.key === "Enter") {
        const first = homeResults.querySelector("a.heading-result");
        if (first) {
          event.preventDefault();
          window.location.assign(first.href);
        }
      }
    });
    homeClear.addEventListener("click", () => {
      homeInput.value = "";
      renderHome();
      homeInput.focus();
    });
  }
})();


/* Load the document-intake feature on the homepage and service pages.
 * The document module creates its form before the shared Formspree handler loads.
 */
(() => {
  "use strict";
  const raw = location.pathname.split("/").pop() || "index.html";
  let page = raw;
  try { page = decodeURIComponent(raw); } catch (_) {}
  page = page.trim().toLowerCase();
  const excluded = new Set([
    "contact.html", "about.html", "career.html", "consultation-availability.html",
    "privacy-policy.html", "terms-and-conditions.html", "terms-disclaimer.html",
    "thank-you.html", "updates.html", "404.html", "owner profile page.html"
  ]);
  if (excluded.has(page) || window.__EASE_DOCUMENT_INTAKE_LOADER__) return;
  window.__EASE_DOCUMENT_INTAKE_LOADER__ = true;

  const intake = document.createElement("script");
  intake.src = "/ease-document-intake.js?build=20261212-doc-intake-v2";
  intake.onload = () => {
    const handler = document.createElement("script");
    handler.src = "/ease-form-handler.js?build=20261214-success-popup-v1";
    document.head.appendChild(handler);
  };
  document.head.appendChild(intake);
})();


/* Site-wide customer document submission entry points. */
(() => {
  "use strict";
  const sourcePage = (() => {
    const raw = window.location.pathname.split("/").pop() || "index.html";
    try { return decodeURIComponent(raw).trim().slice(0, 120) || "index.html"; }
    catch (_) { return raw.trim().slice(0, 120) || "index.html"; }
  })();
  const uploadTarget = "/#ease-document-intake";
  const uploadHref = "/?source_page=" + encodeURIComponent(sourcePage) + uploadTarget.slice(1);

  if (!document.getElementById("ease-global-submit-documents-style")) {
    const style = document.createElement("style");
    style.id = "ease-global-submit-documents-style";
    style.textContent = `
      .ease-submit-documents-link {
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        min-height: 40px;
        padding: 9px 12px !important;
        border: 1px solid var(--gold, #c89b3c);
        border-radius: 9px;
        background: var(--gold-soft, #f6ecd6);
        color: var(--navy, #0b1f33) !important;
        font-weight: 800 !important;
        white-space: nowrap;
        text-decoration: none !important;
      }
      .ease-submit-documents-link:hover {
        background: var(--gold, #c89b3c);
        color: #17202a !important;
      }
      body.dark .ease-submit-documents-link,
      body.midnight .ease-submit-documents-link {
        background: rgba(200, 155, 60, .13);
        color: var(--ink, #eef5fb) !important;
      }
      body.dark .ease-submit-documents-link:hover,
      body.midnight .ease-submit-documents-link:hover {
        background: var(--gold, #c89b3c);
        color: #17202a !important;
      }
      .ease-bottom-quicklinks .ease-submit-documents-footer-link {
        font-weight: 800;
      }
      @media (min-width: 721px) and (max-width: 840px) {
        .navbar .nav-inner { flex-wrap: wrap; gap: 12px; }
        .navbar .menu-btn { display: block; }
        .navbar .nav-links {
          display: none;
          width: 100%;
          flex-direction: column;
          align-items: stretch;
          padding-top: 8px;
        }
        .navbar .nav-links.open { display: flex; }
        .navbar .nav-links > li { width: 100%; }
        .navbar .nav-links > li > a { display: block; }
        .navbar .nav-links .mode-toggle { width: 100%; }
      }
      @media (max-width: 720px) {
        .ease-submit-documents-item { width: 100%; }
        .ease-submit-documents-item .ease-submit-documents-link {
          display: flex !important;
          width: 100%;
        }
      }
    `;
    document.head.appendChild(style);
  }

  const navLinks = document.querySelector(".navbar .nav-links");
  if (navLinks && !navLinks.querySelector("[data-ease-submit-documents='true']")) {
    const item = document.createElement("li");
    item.className = "ease-submit-documents-item";
    const link = document.createElement("a");
    link.className = "ease-submit-documents-link";
    link.href = uploadHref;
    link.textContent = "Submit Documents";
    link.dataset.easeSubmitDocuments = "true";
    link.setAttribute("aria-label", "Submit documents to Ease Consultancy");
    item.appendChild(link);
    const searchItem = navLinks.querySelector(".ease-nav-search-item");
    if (searchItem) navLinks.insertBefore(item, searchItem);
    else navLinks.appendChild(item);
  }

  document.querySelectorAll(".ease-bottom-quicklinks").forEach(quickLinks => {
    if (quickLinks.querySelector("[data-ease-submit-documents='true']")) return;
    const link = document.createElement("a");
    link.className = "ease-submit-documents-footer-link";
    link.href = uploadHref;
    link.dataset.easeSubmitDocuments = "true";
    const icon = document.createElement("i");
    icon.className = "fa-solid fa-file-arrow-up";
    icon.setAttribute("aria-hidden", "true");
    link.append(icon, document.createTextNode("Submit Documents"));
    quickLinks.prepend(link);
  });
})();


/* Load the privacy-choice notice on every page using the shared navigation controller. */
(() => {
  "use strict";
  if (window.__EASE_PRIVACY_NOTICE_LOADER__) return;
  window.__EASE_PRIVACY_NOTICE_LOADER__ = true;
  if (document.querySelector('script[data-ease-privacy-notice="true"]')) return;
  const script = document.createElement("script");
  script.src = "/ease-privacy-consent.js?build=20261222-privacy-choice-v1";
  script.async = true;
  script.dataset.easePrivacyNotice = "true";
  document.head.appendChild(script);
})();
