import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.SITE_URL || "https://easeconsultancy.in";
const IS_LOCAL_PREVIEW = /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/?$/i.test(BASE);
const VIEWPORTS = [
  { name: "mobile-320", width: 320, height: 740, touch: true, mobile: true },
  { name: "mobile-375", width: 375, height: 812, touch: true, mobile: true },
  { name: "mobile-430", width: 430, height: 932, touch: true, mobile: true },
  { name: "tablet-768", width: 768, height: 1024, touch: true, mobile: false },
  { name: "tablet-1024", width: 1024, height: 768, touch: true, mobile: false },
  { name: "desktop-1366", width: 1366, height: 900, touch: false, mobile: false },
  { name: "desktop-1920", width: 1920, height: 1080, touch: false, mobile: false }
];
const failures = [];
const spacingWarnings = [];
const accessibilityWarnings = [];
const pageResults = [];
const tapTargetWarnings = [];
let pageCount = 0;

const sitemapResponse = await fetch(BASE + "/sitemap.xml", {
  headers: { "cache-control": "no-cache" },
  signal: AbortSignal.timeout(20000)
});
if (!sitemapResponse.ok) throw new Error("Sitemap returned HTTP " + sitemapResponse.status);
const sitemapXml = await sitemapResponse.text();
const routes = [...sitemapXml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)]
  .map(match => match[1].trim())
  .filter(Boolean)
  .map(value => new URL(value))
  .filter(url => url.origin === BASE || url.hostname === "easeconsultancy.in")
  .map(url => url.pathname)
  .filter(path => path !== "/404.html" && path !== "/thank-you.html");

if (!routes.includes("/")) throw new Error("Sitemap is missing the homepage.");
if (!routes.length) throw new Error("Sitemap contains no indexable page URLs.");

const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: viewport.mobile ? 2 : 1,
      isMobile: viewport.mobile,
      hasTouch: viewport.touch
    });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(30000);
    page.setDefaultTimeout(5000);

    // Capture runtime errors from the very first, fresh-context navigation,
    // including the first-visit privacy notice before a preference is saved.
    page.on("pageerror", error => {
      const message = error?.message || String(error);
      // Turnstile rejects localhost because its production site key is bound
      // to easeconsultancy.in. Ignore only that known host restriction in the
      // local PR preview; every other browser JavaScript error remains fatal.
      if (IS_LOCAL_PREVIEW && /\[Cloudflare Turnstile\] Error: 110200\b/i.test(message)) {
        console.log("INFO " + viewport.name + " local preview Turnstile host restriction ignored (110200)");
        return;
      }
      failures.push(viewport.name + " " + page.url() + " JavaScript error: " + message);
    });

    // Each new viewport context starts without a saved privacy preference.
    // Exercise the first-visit choice once, then test navigation on all pages
    // with the visitor's saved "Essential only" preference in place.
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    const privacyChoice = page.locator("#ease-privacy-banner [data-ease-privacy-essential]");
    await privacyChoice.waitFor({ state: "visible", timeout: 10000 });
    await privacyChoice.click();
    await page.waitForFunction(() => {
      const banner = document.getElementById("ease-privacy-banner");
      return Boolean(banner && banner.hidden &&
        localStorage.getItem("ease-privacy-choice") === "essential-only");
    }, null, { timeout: 5000 });
    console.log("PASS " + viewport.name + " first-visit privacy choice saved and dismissed");

    for (const route of routes) {
      const url = BASE + route;
      try {
        const response = await page.goto(url, { waitUntil: "domcontentloaded" });
        if (!response || !response.ok()) {
          throw new Error("HTTP " + (response ? response.status() : "no response"));
        }
        await page.waitForTimeout(100);

        const metrics = await page.evaluate(() => {
          const visible = element => {
            const rect = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            return rect.width > 0 && rect.height > 0 && style.display !== "none" &&
              style.visibility !== "hidden";
          };
          const padding = element => {
            const style = getComputedStyle(element);
            return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft]
              .map(value => Number.parseFloat(value) || 0);
          };
          const cardSelector = [
            ".service-card", ".info-card", ".form-card", ".legal-card",
            ".service-guide-related", ".calculator-card", ".calc-card",
            ".tool-card", ".hero-card", ".visual-card"
          ].join(",");
          const cards = [...document.querySelectorAll(cardSelector)].filter(visible);
          const sectionNodes = [...new Set(document.querySelectorAll("section:not(.hero), .section"))].filter(visible);
          const gridParents = [...new Set(cards.map(card => card.parentElement).filter(Boolean))]
            .filter(parent => {
              const style = getComputedStyle(parent);
              const children = [...parent.children].filter(child => child.matches(cardSelector) && visible(child));
              return children.length > 1 && (style.display === "grid" || style.display === "flex");
            })
            .map(parent => {
              const style = getComputedStyle(parent);
              return {
                columnGap: Number.parseFloat(style.columnGap) || 0,
                rowGap: Number.parseFloat(style.rowGap) || 0
              };
            });
          const sectionPadding = sectionNodes.map(padding);
          const cardPadding = cards.map(card => {
            const own = padding(card);
            if (!card.matches(".service-card")) return own;
            const linkedSurface = card.querySelector(".service-card-link") || card.closest(".service-card-link");
            if (!linkedSurface) return own;
            const linkedPadding = padding(linkedSurface);
            return own.map((value, index) => Math.max(value, linkedPadding[index]));
          });
          const allPadding = values => values.length
            ? Math.min(...values.map(value => Math.min(value[1], value[3])))
            : null;
          const documentWidth = Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth || 0);
          const overflowElements = documentWidth > window.innerWidth + 2
            ? [...document.querySelectorAll("body *")].map(element => {
              const rect = element.getBoundingClientRect();
              const style = getComputedStyle(element);
              const parent = element.parentElement;
              const parentRect = parent?.getBoundingClientRect();
              return {
                tag: element.tagName.toLowerCase(),
                id: element.id || "",
                className: typeof element.className === "string" ? element.className.trim().slice(0, 100) : "",
                text: (element.getAttribute("aria-label") || element.textContent || "").trim().replace(/\s+/g, " ").slice(0, 70),
                left: Math.round(rect.left),
                right: Math.round(rect.right),
                width: Math.round(rect.width),
                scrollWidth: element.scrollWidth,
                clientWidth: element.clientWidth,
                position: style.position,
                display: style.display,
                flexShrink: style.flexShrink,
                whiteSpace: style.whiteSpace,
                overflowX: style.overflowX,
                parent: parent ? parent.tagName.toLowerCase() + (parent.id ? "#" + parent.id : "") + (typeof parent.className === "string" && parent.className.trim() ? "." + parent.className.trim().replace(/\s+/g, ".").slice(0, 70) : "") : "",
                parentRight: parentRect ? Math.round(parentRect.right) : null
              };
            })
            .filter(item => item.width > 0 && (item.left < -1 || item.right > window.innerWidth + 1))
            .sort((a, b) => Math.max(Math.abs(a.left), a.right - window.innerWidth) - Math.max(Math.abs(b.left), b.right - window.innerWidth))
            .slice(-18)
            : [];
          return {
            title: document.title,
            width: window.innerWidth,
            documentWidth,
            overflowElements,
            hasMain: Boolean(document.querySelector("main")),
            sectionCount: sectionNodes.length,
            cardCount: cards.length,
            gridParents,
            minSectionPadding: allPadding(sectionPadding),
            minCardPadding: allPadding(cardPadding),
            searchExists: Boolean(document.getElementById("easeNavSearchInput")),
            searchVisible: Boolean(document.getElementById("easeNavSearchInput") &&
              visible(document.getElementById("easeNavSearchInput")))
          };
        });

        if (!metrics.hasMain && !accessibilityWarnings.includes(route + " is missing a <main> landmark.")) {
          accessibilityWarnings.push(route + " is missing a <main> landmark.");
        }
        if (metrics.documentWidth > metrics.width + 2) {
          failures.push(viewport.name + " " + route + " horizontal overflow: " +
            metrics.documentWidth + "px document on " + metrics.width + "px viewport. " +
            "Elements: " + JSON.stringify(metrics.overflowElements));
        }
        let navigationState = null;
        if (metrics.searchExists) {
          const input = page.locator("#easeNavSearchInput").first();
          if ((viewport.mobile || viewport.name.startsWith("tablet")) && !(await input.isVisible())) {
            const menu = page.locator("#menuBtn").first();
            if (await menu.count() && await menu.isVisible()) {
              await menu.click();
              await page.waitForFunction(() => {
                const nav = document.querySelector(".navbar .nav-links");
                const search = document.getElementById("easeNavSearchInput");
                if (!nav || !search || !nav.classList.contains("open")) return false;
                const navStyle = getComputedStyle(nav);
                const rect = search.getBoundingClientRect();
                return navStyle.display !== "none" && navStyle.visibility !== "hidden" &&
                  navStyle.opacity !== "0" && rect.width >= 60 && rect.height > 0;
              }, null, { timeout: 2500 });
            }
          }
          navigationState = await page.evaluate(() => {
            const nav = document.getElementById("navLinks");
            if (!nav) return { present: false, labels: [], ownerItems: [], targets: [] };
            const anchors = [...nav.querySelectorAll("a")];
            const labels = anchors.map(link => (link.textContent || "").trim().toLocaleLowerCase()).filter(Boolean);
            const ownerItems = anchors
              .filter(link => /about owner|owner profile/i.test((link.textContent || "") + " " + (link.getAttribute("href") || "")))
              .map(link => ({ label: (link.textContent || "").trim(), href: link.getAttribute("href") || "" }));
            const visible = element => {
              const rect = element.getBoundingClientRect();
              const style = getComputedStyle(element);
              return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
            };
            const targets = [...nav.querySelectorAll("a, button, input, [role='button']")]
              .filter(visible)
              .map(element => {
                const rect = element.getBoundingClientRect();
                return {
                  label: (element.getAttribute("aria-label") || element.textContent || element.getAttribute("placeholder") || "").trim().slice(0, 80),
                  width: Math.round(rect.width * 10) / 10,
                  height: Math.round(rect.height * 10) / 10,
                  tag: element.tagName.toLowerCase()
                };
              });
            return { present: true, labels, ownerItems, targets };
          });
          if (!navigationState.present) {
            failures.push(viewport.name + " " + route + " primary navigation container is missing.");
          } else {
            const requiredLabels = ["home", "services", "calculator", "about us", "business updates"];
            const missingLabels = requiredLabels.filter(label => !navigationState.labels.includes(label));
            if (missingLabels.length) {
              failures.push(viewport.name + " " + route + " primary navigation is missing: " + missingLabels.join(", "));
            }
            if (navigationState.ownerItems.length) {
              failures.push(viewport.name + " " + route + " obsolete owner link remains in primary navigation: " + JSON.stringify(navigationState.ownerItems));
            }
            if (viewport.touch) {
              const undersized = navigationState.targets.filter(target => target.width < 24 || target.height < 24);
              for (const target of undersized) {
                tapTargetWarnings.push(viewport.name + " " + route + " navigation target below 24x24 CSS px: " + JSON.stringify(target));
              }
            }
          }
          if (!(await input.isVisible())) {
            failures.push(viewport.name + " " + route + " navigation search exists but is not reachable.");
          } else {
            await input.click();
            const searchStyle = await page.evaluate(() => {
              const input = document.getElementById("easeNavSearchInput");
              const shell = input?.closest(".ease-nav-search");
              if (!input || !shell) return null;
              const inputCss = getComputedStyle(input);
              const shellCss = getComputedStyle(shell);
              const icon = shell.querySelector("i");
              return {
                inputOutline: Number.parseFloat(inputCss.outlineWidth) || 0,
                inputBorder: Math.max(
                  Number.parseFloat(inputCss.borderTopWidth) || 0,
                  Number.parseFloat(inputCss.borderRightWidth) || 0,
                  Number.parseFloat(inputCss.borderBottomWidth) || 0,
                  Number.parseFloat(inputCss.borderLeftWidth) || 0
                ),
                shellBorder: Math.max(
                  Number.parseFloat(shellCss.borderTopWidth) || 0,
                  Number.parseFloat(shellCss.borderRightWidth) || 0,
                  Number.parseFloat(shellCss.borderBottomWidth) || 0,
                  Number.parseFloat(shellCss.borderLeftWidth) || 0
                ),
                iconPresent: Boolean(icon),
                inputWidth: input.getBoundingClientRect().width
              };
            });
            if (!searchStyle || searchStyle.inputOutline > 0.5 ||
                searchStyle.inputBorder > 0.5 || searchStyle.shellBorder > 0.5 ||
                !searchStyle.iconPresent || searchStyle.inputWidth < 60) {
              failures.push(viewport.name + " " + route +
                " navigation search is boxed, outlined or visually incomplete: " +
                JSON.stringify(searchStyle));
            }
          }
        } else if (!route.endsWith("/404.html") && !route.endsWith("/thank-you.html")) {
          failures.push(viewport.name + " " + route + " is missing the navigation search.");
        }

        if (metrics.minSectionPadding !== null && metrics.minSectionPadding < 15) {
          spacingWarnings.push(viewport.name + " " + route +
            " section gutter below 15px (min " + metrics.minSectionPadding.toFixed(1) + "px).");
        }
        if (metrics.minCardPadding !== null && metrics.minCardPadding < 12) {
          spacingWarnings.push(viewport.name + " " + route +
            " main card padding below 12px (min " + metrics.minCardPadding.toFixed(1) + "px).");
        }
        const tightGrid = metrics.gridParents.some(gap => gap.columnGap < 10 && gap.rowGap < 10);
        if (tightGrid) {
          spacingWarnings.push(viewport.name + " " + route +
            " has a card grid with less than 10px gap.");
        }

        pageResults.push({
          route,
          viewport: viewport.name,
          viewportWidth: metrics.width,
          documentWidth: metrics.documentWidth,
          hasMain: metrics.hasMain,
          sectionCount: metrics.sectionCount,
          cardCount: metrics.cardCount,
          searchVisible: metrics.searchVisible,
          navigationLabels: navigationState?.labels || [],
          ownerNavigationItems: navigationState?.ownerItems || []
        });
        pageCount++;
        console.log("PASS", viewport.name, route,
          "width=" + metrics.documentWidth + "/" + metrics.width,
          "sections=" + metrics.sectionCount, "cards=" + metrics.cardCount);
      } catch (error) {
        failures.push(viewport.name + " " + route + ": " + error.message);
        console.error("FAIL", viewport.name, route, error.message);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  target: "Responsive layout, navigation consistency, touch targets and spacing",
  viewports: VIEWPORTS,
  sitemapPages: routes.length,
  pageViewportChecks: pageCount,
  failures,
  spacingWarnings,
  accessibilityWarnings,
  tapTargetWarnings,
  pages: pageResults
};
fs.mkdirSync(path.join(process.cwd(), "artifacts"), { recursive: true });
fs.writeFileSync(
  path.join(process.cwd(), "artifacts", "layout-audit-report.json"),
  JSON.stringify(report, null, 2)
);

console.log("\nFull-page layout audit");
console.log("Viewport matrix:", VIEWPORTS.map(item => item.name + " " + item.width + "px").join(", "));
console.log("Sitemap pages:", routes.length);
console.log("Page/viewport checks completed:", pageCount);
console.log("Horizontal overflow / navigation-search failures / JavaScript errors:", failures.length);
console.log("Spacing warnings:", spacingWarnings.length);
console.log("Accessibility warnings:", accessibilityWarnings.length);
console.log("Navigation touch-target warnings:", tapTargetWarnings.length);
console.log("Machine-readable report: artifacts/layout-audit-report.json");
if (accessibilityWarnings.length) {
  console.warn("\\nAccessibility review items:");
  for (const warning of accessibilityWarnings) console.warn(" - " + warning);
}
if (tapTargetWarnings.length) {
  console.warn("\\nNavigation touch-target review items:");
  for (const warning of tapTargetWarnings.slice(0, 40)) console.warn(" - " + warning);
  if (tapTargetWarnings.length > 40) console.warn(" - ... and " + (tapTargetWarnings.length - 40) + " more.");
}
if (spacingWarnings.length) {
  console.warn("\nSpacing review items:");
  for (const warning of spacingWarnings.slice(0, 60)) console.warn(" - " + warning);
  if (spacingWarnings.length > 60) console.warn(" - ... and " + (spacingWarnings.length - 60) + " more.");
}
if (failures.length) {
  console.error("\nLayout audit failures:");
  for (const failure of failures) console.error(" - " + failure);
  process.exit(1);
}
console.log("\nEvery sitemap page passed the mobile/desktop overflow and borderless-search checks.");
