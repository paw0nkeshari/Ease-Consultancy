/* Shared Ease Consultancy heading search for the navigation and homepage search box. */
(() => {
  "use strict";

  if (window.__EASE_NAV_SEARCH_INITIALIZED__) return;
  window.__EASE_NAV_SEARCH_INITIALIZED__ = true;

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
    homeInput.setAttribute("aria-controls", homeResults.id);
    homeInput.setAttribute("aria-expanded", "false");

    const renderHome = () => {
      const query = homeInput.value.trim();
      homeClear.hidden = !query;
      homeResults.replaceChildren();

      if (!query) {
        homeMeta.textContent = "Search by heading across all available pages.";
        homeInput.setAttribute("aria-expanded", "false");
        return;
      }

      const result = findMatches(query);
      if (result.reason) {
        homeMeta.textContent = statusText(result);
        homeInput.setAttribute("aria-expanded", "false");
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
      homeInput.setAttribute("aria-expanded", String(result.matches.length > 0));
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
