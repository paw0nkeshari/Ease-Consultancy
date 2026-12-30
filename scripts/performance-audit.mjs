import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.SITE_URL || "https://easeconsultancy.in";
const ROUTES = ["/", "/services.html", "/contact.html", "/updates.html", "/Auditing.html", "/finance.html"];
const VIEWPORTS = [
  { name: "mobile-320", width: 320, height: 740, mobile: true },
  { name: "mobile-375", width: 375, height: 812, mobile: true },
  { name: "mobile-430", width: 430, height: 932, mobile: true },
  { name: "tablet-768", width: 768, height: 1024, mobile: false },
  { name: "tablet-1024", width: 1024, height: 768, mobile: false },
  { name: "desktop-1366", width: 1366, height: 900, mobile: false },
  { name: "desktop-1920", width: 1920, height: 1080, mobile: false }
];
const results = [];
const failures = [];
const warnings = [];
const browser = await chromium.launch({ headless: true });

try {
  for (const viewport of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: viewport.mobile ? 2 : 1,
      isMobile: viewport.mobile,
      hasTouch: viewport.mobile
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.__EASE_LCP_MS = 0;
      try {
        const observer = new PerformanceObserver(list => {
          const entries = list.getEntries();
          if (entries.length) window.__EASE_LCP_MS = entries[entries.length - 1].startTime;
        });
        observer.observe({ type: "largest-contentful-paint", buffered: true });
      } catch (_) {}
    });
    page.setDefaultNavigationTimeout(30000);

    for (const route of ROUTES) {
      const response = await page.goto(BASE + route, { waitUntil: "load" });
      if (!response || !response.ok()) {
        failures.push(viewport.name + " " + route + " returned HTTP " + (response ? response.status() : "no response"));
        continue;
      }
      await page.waitForTimeout(500);
      await page.waitForFunction(() => document.querySelector("#ease-privacy-launcher"), null, { timeout: 10000 }).catch(() => {});
      const state = await page.evaluate(() => {
        const navigation = performance.getEntriesByType("navigation")[0];
        const resources = performance.getEntriesByType("resource");
        const images = [...document.images];
        const actionButton = document.querySelector(
          "main a.btn-primary[href], main a.btn-secondary[href], main a.contact-direct-whatsapp[href], main .calculator-directory-link, main button[type='submit']:not(:disabled), main button.btn:not(:disabled)"
        );
        const actionStyle = actionButton ? getComputedStyle(actionButton) : null;
        const actionBefore = actionButton ? getComputedStyle(actionButton, "::before") : null;
        const calculatorNavLinks = [...document.querySelectorAll(".nav-dropdown [data-calc-link]")];
        const calculatorNavGroups = [...document.querySelectorAll(".nav-dropdown")];
        const calculatorChoiceStyle = calculatorNavLinks[0] ? getComputedStyle(calculatorNavLinks[0]) : null;
        const heroCard = document.querySelector(".hero-card");
        const heroCardStyle = heroCard ? getComputedStyle(heroCard) : null;
        const heroCardRect = heroCard ? heroCard.getBoundingClientRect() : null;
        const directoryButton = document.querySelector(".calculator-directory-link");
        const directoryStyle = directoryButton ? getComputedStyle(directoryButton) : null;
        return {
          title: document.title,
          actionButtonStyle: actionStyle ? {
            found: true,
            borderWidth: actionStyle.borderTopWidth,
            borderRadius: actionStyle.borderTopLeftRadius,
            borderColor: actionStyle.borderTopColor,
            backgroundColor: actionStyle.backgroundColor,
            goldFill: actionBefore?.backgroundColor || null,
            fillWidth: actionBefore?.width || null,
            fillHeight: actionBefore?.height || null,
            overflow: actionStyle.overflow,
            transitionDuration: actionStyle.transitionDuration
          } : { found: false },
          calculatorNavigation: {
            linkCount: calculatorNavLinks.length,
            groupCount: calculatorNavGroups.length,
            choiceFontSize: calculatorChoiceStyle?.fontSize || null,
            duplicateDirectoryPresent: Boolean(document.querySelector("#calculator-directory"))
          },
          heroSummaryCard: {
            found: Boolean(heroCard),
            visible: Boolean(heroCard && heroCardStyle && heroCardRect &&
              heroCardStyle.display !== "none" && heroCardStyle.visibility !== "hidden" &&
              Number(heroCardStyle.opacity) > 0 && heroCardRect.width > 0 && heroCardRect.height > 0 &&
              heroCardRect.right > 0 && heroCardRect.left < window.innerWidth),
            display: heroCardStyle?.display || null,
            width: heroCardRect ? Math.round(heroCardRect.width) : 0,
            viewportWidth: window.innerWidth
          },
          viewportWidth: window.innerWidth,
          documentWidth: Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth || 0),
          domContentLoadedMs: navigation ? Math.round(navigation.domContentLoadedEventEnd) : null,
          loadEventMs: navigation ? Math.round(navigation.loadEventEnd) : null,
          firstContentfulPaintMs: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime || 0),
          lcpMs: Math.round(window.__EASE_LCP_MS || 0),
          transferredBytes: resources.reduce((sum, item) => sum + (item.transferSize || 0), 0),
          resourceCount: resources.length,
          imageCount: images.length,
          brokenImages: images.filter(image => image.complete && image.naturalWidth === 0).map(image => image.currentSrc || image.src),
          missingImageAlt: images.filter(image => !image.hasAttribute("alt")).map(image => image.currentSrc || image.src),
          privacyLauncher: Boolean(document.querySelector("#ease-privacy-launcher")),
          privacyBanner: Boolean(document.querySelector("#ease-privacy-banner")),
          privacyLauncherOverlapsContact: (() => {
            const launcher = document.querySelector("#ease-privacy-launcher");
            const contact = document.querySelector("#ease-contact-cta");
            if (!launcher || !contact) return false;
            const a = launcher.getBoundingClientRect();
            const b = contact.getBoundingClientRect();
            return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
          })()
        };
      });
      const item = { viewport: viewport.name, route, ...state };
      results.push(item);
      if (["/", "/services.html", "/contact.html", "/finance.html"].includes(route)) {
        const b = state.actionButtonStyle;
        if (!b.found) failures.push(viewport.name + " " + route + " missing a primary action button for Uiverse style verification");
        else {
          if (b.borderWidth !== "2px") failures.push(viewport.name + " " + route + " action button border is not 2px");
          if (b.borderRadius !== "34px") failures.push(viewport.name + " " + route + " action button does not use the Uiverse pill radius");
          if (b.goldFill !== "rgb(193, 163, 98)") failures.push(viewport.name + " " + route + " action button hover fill is not Uiverse gold");
          if (b.overflow !== "hidden") failures.push(viewport.name + " " + route + " action button does not clip its animated fill");
          const fillWidth = Number.parseFloat(b.fillWidth || "0");
          if (!fillWidth || fillWidth < 140) failures.push(viewport.name + " " + route + " gold fill is too narrow for a wide action button");
        }
      }
      if (route === "/finance.html") {
        const menu = state.calculatorNavigation;
        if (menu.linkCount !== 26) failures.push(viewport.name + " finance page must expose all 26 calculator choices in category navigation (found " + menu.linkCount + ")");
        if (menu.groupCount !== 4) failures.push(viewport.name + " finance page must retain all four calculator categories (found " + menu.groupCount + ")");
        if (menu.duplicateDirectoryPresent) failures.push(viewport.name + " finance page still contains the duplicate calculator directory");
        if (!state.heroSummaryCard.found || !state.heroSummaryCard.visible) {
          failures.push(viewport.name + " finance hero summary card is hidden or clipped");
        }
      }
      if (state.documentWidth > state.viewportWidth + 2) failures.push(viewport.name + " " + route + " horizontal overflow");
      if (state.brokenImages.length) failures.push(viewport.name + " " + route + " broken images: " + state.brokenImages.join(", "));
      if (!state.privacyLauncher) failures.push(viewport.name + " " + route + " is missing the Privacy choices control");
      if (state.privacyLauncherOverlapsContact) failures.push(viewport.name + " " + route + " privacy launcher overlaps the floating contact actions");
      if (["/", "/services.html", "/contact.html", "/finance.html"].includes(route) && viewport.name === "desktop") {
        const actionSelector = route === "/contact.html"
          ? "main form button.submit:not(:disabled)"
          : route === "/finance.html"
            ? "main .calculator-directory-jump[href]"
            : "main a.btn-primary[href], main a.btn-secondary[href]";
        const actionButton = page.locator(actionSelector).first();
        if (await actionButton.count()) {
          await actionButton.scrollIntoViewIfNeeded();
          await actionButton.hover({ timeout: 10000 });
          await page.waitForTimeout(700);
          const hoverStyle = await actionButton.evaluate(element => {
            const rect = element.getBoundingClientRect();
            const point = document.elementFromPoint(rect.left + 6, rect.top + 6);
            return {
              scale: getComputedStyle(element).scale,
              transform: getComputedStyle(element).transform,
              matchesHover: element.matches(":hover"),
              pointerTargetIsButton: point === element || element.contains(point),
              pointerTarget: point ? point.tagName + "." + String(point.className || "") : "none",
              beforeTransform: getComputedStyle(element, "::before").transform,
              boundsWidth: rect.width,
              layoutWidth: element.offsetWidth
            };
          });
          console.log("BUTTON HOVER STYLE", route, JSON.stringify(hoverStyle));
          if (!hoverStyle.matchesHover) failures.push(route + " action button did not receive the pointer hover state");
          if (hoverStyle.scale !== "1.1") failures.push(route + " action button hover scale is not 1.1");
          if (hoverStyle.beforeTransform === "none" || hoverStyle.beforeTransform === "matrix(0, 0, 0, 0, 0, 0)") failures.push(route + " action button hover fill did not animate");
          await page.mouse.move(1, 1);
        } else {
          failures.push(route + " is missing a hoverable action button");
        }
      }
      if (state.missingImageAlt.length) warnings.push(viewport.name + " " + route + " images missing alt: " + state.missingImageAlt.length);
      if (state.lcpMs > 5000) warnings.push(viewport.name + " " + route + " LCP exceeds 5 seconds: " + state.lcpMs + "ms");
      if (state.loadEventMs > 12000) warnings.push(viewport.name + " " + route + " load event exceeds 12 seconds: " + state.loadEventMs + "ms");
      console.log("PERF", viewport.name, route, JSON.stringify({
        dcl: state.domContentLoadedMs, load: state.loadEventMs, fcp: state.firstContentfulPaintMs,
        lcp: state.lcpMs, transferredBytes: state.transferredBytes, resources: state.resourceCount,
        images: state.imageCount
      }));

      if (route === "/Auditing.html" && viewport.name === "mobile") {
        const launcher = page.locator("#ease-privacy-launcher");
        const banner = page.locator("#ease-privacy-banner");
        await launcher.click();
        const intersects = await page.evaluate(() => {
          const privacy = document.querySelector("#ease-privacy-banner");
          const contact = document.querySelector("#ease-contact-cta");
          if (!privacy || !contact) return false;
          const a = privacy.getBoundingClientRect();
          const b = contact.getBoundingClientRect();
          return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        });
        if (intersects) failures.push("Mobile Auditing page privacy notice overlaps the floating enquiry/contact group");
        await launcher.click();
        console.log("PRIVACY notice/contact CTA collision check", intersects ? "FAIL" : "PASS");
      }

      if (route === "/" && viewport.name === "mobile") {
        const banner = page.locator("#ease-privacy-banner");
        const launcher = page.locator("#ease-privacy-launcher");
        if (!(await banner.isVisible().catch(() => false))) failures.push("Privacy notice did not open for a first-time visitor");
        await page.locator("[data-ease-privacy-essential]").click();
        const stored = await page.evaluate(() => localStorage.getItem(["ease", "privacy", "choice"].join("-")));
        if (stored !== "essential-only") failures.push("Essential-only privacy choice was not stored");
        if (await banner.isVisible().catch(() => false)) failures.push("Privacy notice remained open after the choice was saved");
        await launcher.click();
        if (!(await banner.isVisible().catch(() => false))) failures.push("Privacy choices control did not reopen the notice");
        console.log("PRIVACY choice banner open/save/reopen journey checked");
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}

fs.mkdirSync(path.join(process.cwd(), "artifacts"), { recursive: true });
const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  routeCount: ROUTES.length,
  viewportCount: VIEWPORTS.length,
  results,
  warnings,
  failures
};
fs.writeFileSync(path.join(process.cwd(), "artifacts", "performance-report.json"), JSON.stringify(report, null, 2));
console.log("PERFORMANCE SUMMARY", JSON.stringify({
  pages: results.length,
  warnings: warnings.length,
  failures: failures.length,
  averageLoadMs: results.length ? Math.round(results.reduce((sum, item) => sum + (item.loadEventMs || 0), 0) / results.length) : null,
  averageLcpMs: results.length ? Math.round(results.reduce((sum, item) => sum + (item.lcpMs || 0), 0) / results.length) : null
}));
if (failures.length) {
  for (const failure of failures) console.error(" - " + failure);
  process.exitCode = 1;
}
