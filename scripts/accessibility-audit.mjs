import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const BASE = process.env.SITE_URL || "https://easeconsultancy.in";
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const PRIORITY = new Set([
  "/", "/services.html", "/contact.html", "/career.html",
  "/consultation-availability.html", "/finance.html",
  "/privacy-policy.html",
  "/terms-and-conditions.html", "/15cb-certificate.html",
  "/gst-registration-return-filing.html", "/loan-assistance.html"
]);
const MOBILE_PRIORITY = new Set([
  "/", "/contact.html", "/career.html", "/consultation-availability.html",
  "/finance.html", "/services.html"
]);
const failures = [];
const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  target: "WCAG 2.2 AA plus axe-core best-practice rules",
  routes: [],
  scans: 0,
  keyboardChecks: [],
  violations: []
};

const sitemap = fs.readFileSync(path.join(process.cwd(), "sitemap.xml"), "utf8");
const routes = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/gi)]
  .map(match => new URL(match[1].replaceAll("&amp;", "&")))
  .filter(url => (url.origin === BASE || url.hostname === "easeconsultancy.in") && (url.pathname === "/" || /\.html?$/i.test(url.pathname)))
  .map(url => url.pathname)
  .filter((route, index, all) => all.indexOf(route) === index)
  .sort((a, b) => a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b));

if (!routes.length) throw new Error("No same-origin HTML routes were found in sitemap.xml.");

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.setDefaultNavigationTimeout(30000);
page.setDefaultTimeout(10000);

const KEYBOARD_PRIORITY = new Set([
  "/", "/services.html", "/contact.html", "/career.html",
  "/consultation-availability.html", "/privacy-policy.html"
]);

async function checkKeyboardNavigation(route) {
  if (!KEYBOARD_PRIORITY.has(route)) return;

  await page.evaluate(() => {
    // Start sequential keyboard navigation from the document, not from a
    // control that a non-modal first-visit notice may have focused.
    document.body.setAttribute("tabindex", "-1");
    document.body.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });

  const skipLinkPresent = await page.locator(".ease-skip-link").count();
  if (!skipLinkPresent) {
    failures.push(route + " is missing the injected Skip to main content link.");
    report.keyboardChecks.push({ route, passed: false, reason: "skip-link-missing", focused: [] });
    return;
  }

  await page.keyboard.press("Tab");
  const firstFocus = await page.evaluate(() => {
    const el = document.activeElement;
    return {
      className: typeof el?.className === "string" ? el.className : "",
      href: el?.getAttribute?.("href") || "",
      text: (el?.innerText || el?.textContent || "").trim().replace(/\s+/g, " ").slice(0, 100),
      visible: Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden"),
      transform: el ? getComputedStyle(el).transform : ""
    };
  });

  let passed = firstFocus.className.split(/\s+/).includes("ease-skip-link") &&
    firstFocus.href.startsWith("#") && firstFocus.visible;
  const focused = [];
  if (!passed) {
    failures.push(route + " does not place a visible Skip to main content link first in keyboard order.");
  }

  for (let index = 0; index < 10; index += 1) {
    const state = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return null;
      const style = getComputedStyle(el);
      const tag = el.tagName.toLowerCase();
      const interactive = el.matches("a,button,input,select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=radio],[role=menuitem],[tabindex]");
      const labelledBy = (el.getAttribute("aria-labelledby") || "")
        .split(/\s+/).filter(Boolean)
        .map(id => document.getElementById(id)?.textContent || "")
        .join(" ");
      const name = (
        el.getAttribute("aria-label") ||
        labelledBy ||
        (el.labels && el.labels.length ? Array.from(el.labels).map(label => label.innerText || label.textContent || "").join(" ") : "") ||
        el.getAttribute("title") ||
        el.getAttribute("alt") ||
        (tag === "input" ? (el.value || el.getAttribute("placeholder") || "") : "") ||
        el.innerText ||
        el.textContent ||
        ""
      ).trim().replace(/\s+/g, " ").slice(0, 120);
      const hiddenAncestor = Boolean(el.closest('[aria-hidden="true"],[inert]'));
      const rect = el.getBoundingClientRect();
      return {
        tag,
        role: el.getAttribute("role") || "",
        name,
        visible: style.display !== "none" && style.visibility !== "hidden" &&
          rect.width > 0 && rect.height > 0,
        hiddenAncestor,
        tabIndex: el.tabIndex,
        href: el.getAttribute("href") || ""
      };
    });

    if (!state) break;
    focused.push(state);
    if (!state.visible || state.hiddenAncestor || state.tabIndex < 0) {
      passed = false;
      failures.push(route + " has an invisible or hidden element in keyboard tab order: " + JSON.stringify(state));
    }
    if (!state.name) {
      passed = false;
      failures.push(route + " has an unnamed keyboard-focusable control: " + JSON.stringify(state));
    }
    await page.keyboard.press("Tab");
  }

  report.keyboardChecks.push({
    route,
    passed,
    firstFocus: firstFocus.className,
    focusedCount: focused.length,
    focused
  });
  console.log("KEYBOARD", route, "passed=" + passed, "focused=" + focused.length, "skipLinkFirst=" + firstFocus.className.split(/\s+/).includes("ease-skip-link"));
}

async function scan(route, theme, viewport) {
  // Let theme-class and viewport-driven style updates settle before Axe reads computed colours.
  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  // Theme and control styles transition for up to 200ms. Wait for the stable
  // end state so axe evaluates the visible theme, not intermediate colours.
  await page.waitForTimeout(300);
  // The live privacy notice is injected by an async script. After switching
  // themes, wait for its visible kicker to settle at WCAG AA contrast before
  // Axe samples computed colours. A timeout remains a hard audit failure.
  if (theme === "dark" || theme === "midnight") {
    await page.waitForFunction(() => {
      const banner = document.querySelector("#ease-privacy-banner");
      const kicker = banner?.querySelector(".ease-privacy-kicker");
      if (!banner || banner.hidden || !kicker) return true;
      const bannerStyle = getComputedStyle(banner);
      if (bannerStyle.display === "none" || bannerStyle.visibility === "hidden") return true;
      const parse = (value) => {
        const parts = value.match(/[\\d.]+/g);
        return parts && parts.length >= 3 ? parts.slice(0, 3).map(Number) : null;
      };
      const luminance = (rgb) => {
        const channels = rgb.map(value => {
          const channel = value / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
      };
      const foreground = parse(getComputedStyle(kicker).color);
      const background = parse(bannerStyle.backgroundColor);
      if (!foreground || !background) return false;
      const light = Math.max(luminance(foreground), luminance(background));
      const dark = Math.min(luminance(foreground), luminance(background));
      return (light + 0.05) / (dark + 0.05) >= 4.5;
    }, null, { timeout: 5000 });
  }
  if (route === "/services.html") {
    const themeDebug = await page.evaluate(() => {
      const navLinks = Array.from(document.querySelectorAll(".navbar .nav-links > li > a")).slice(0, 8);
      const jump = document.querySelector(".service-quick-nav a");
      const primary = document.querySelector("a.primary, .primary");
      const testimonial = document.querySelector(".testimonial-inner > .section-head > p");
      const legal = document.querySelector(".legal-contact > a");
      const cta = document.querySelector('.cta-box > a[href^="tel:"]');
      const styleSheets = Array.from(document.styleSheets);
      const themeSheet = styleSheets.find(sheet =>
        sheet.href && sheet.href.includes("ease-theme-system.css")
      );
      const sheetInfo = styleSheets.map((sheet, index) => {
        let ruleCount = null;
        try { ruleCount = sheet.cssRules?.length ?? null; } catch {}
        const owner = sheet.ownerNode;
        return {
          index,
          href: sheet.href || "[inline]",
          ruleCount,
          disabled: sheet.disabled,
          media: sheet.media?.mediaText || "",
          mediaMatches: !sheet.media?.mediaText || window.matchMedia(sheet.media.mediaText).matches,
          ownerDisabled: owner?.disabled ?? false,
          ownerMedia: owner?.media || "",
          ownerId: owner?.id || "",
          ownerTag: owner?.tagName || "",
          ownerText: owner?.tagName === "STYLE" ? (owner.textContent || "").trim().slice(0, 220) : ""
        };
      });
      const matchedRules = (element) => {
        if (!element) return [];
        const matches = [];
        const visit = (rules, sheetHref, sheetIndex, trail = "") => {
          for (const rule of Array.from(rules || [])) {
            if (rule.style && rule.selectorText) {
              const selectors = rule.selectorText.split(",");
              const matched = selectors.filter(selector => {
                try { return element.matches(selector.trim()); } catch { return false; }
              });
              const color = rule.style.getPropertyValue("color");
              const background = rule.style.getPropertyValue("background-color") || rule.style.getPropertyValue("background");
              if (matched.length && (color || background)) {
                matches.push({
                  sheet: sheetHref || "[inline]",
                  sheetIndex,
                  at: trail,
                  selector: matched.join(", "),
                  color: color ? color + (rule.style.getPropertyPriority("color") ? " !" + rule.style.getPropertyPriority("color") : "") : "",
                  background: background ? background.slice(0, 90) : ""
                });
              }
            }
            if (rule.cssRules) visit(rule.cssRules, sheetHref, sheetIndex, trail + (rule.conditionText || rule.name || "group") + " / ");
            if (rule.styleSheet) {
              try { visit(rule.styleSheet.cssRules, rule.styleSheet.href || sheetHref, sheetIndex, trail + "@import / "); } catch {}
            }
          }
        };
        styleSheets.forEach((sheet, index) => {
          try { visit(sheet.cssRules, sheet.href || "[inline]", index); } catch {}
        });
        return matches.slice(-30);
      };
      const colorState = (element) => {
        if (!element) return null;
        const style = getComputedStyle(element);
        return {
          tag: element.tagName,
          selectorHint: element.className?.baseVal || element.className || "",
          href: element.getAttribute("href") || "",
          color: style.color,
          background: style.backgroundColor,
          muted: style.getPropertyValue("--muted").trim(),
          themeMuted: style.getPropertyValue("--theme-muted").trim(),
          inlineStyle: element.getAttribute("style") || "",
          inlineColor: element.style.getPropertyValue("color"),
          inlineColorPriority: element.style.getPropertyPriority("color"),
          inlineBackground: element.style.getPropertyValue("background-color"),
          inlineBackgroundPriority: element.style.getPropertyPriority("background-color"),
          parent: element.parentElement ? {
            tag: element.parentElement.tagName,
            className: element.parentElement.className || "",
            inlineStyle: element.parentElement.getAttribute("style") || "",
            color: getComputedStyle(element.parentElement).color,
            background: getComputedStyle(element.parentElement).backgroundColor
          } : null
        };
      };
      const bodyStyle = getComputedStyle(document.body);
      return {
        bodyClass: document.body.className,
        bodyThemeMuted: bodyStyle.getPropertyValue("--theme-muted").trim(),
        bodyMuted: bodyStyle.getPropertyValue("--muted").trim(),
        bodyThemeLink: bodyStyle.getPropertyValue("--theme-link").trim(),
        themeSheetUrl: themeSheet?.href || null,
        themeSheetRuleCount: (() => { try { return themeSheet?.cssRules?.length ?? null; } catch { return "inaccessible"; } })(),
        sheetInfo,
        navLinks: navLinks.map(colorState),
        navMatchedRules: matchedRules(navLinks.find(element => element.getAttribute("href")?.endsWith("services.html")) || navLinks[0]),
        jump: colorState(jump),
        jumpMatchedRules: matchedRules(jump),
        primary: colorState(primary),
        primaryMatchedRules: matchedRules(primary),
        testimonial: colorState(testimonial),
        testimonialMatchedRules: matchedRules(testimonial),
        legal: colorState(legal),
        legalMatchedRules: matchedRules(legal),
        cta: colorState(cta),
        ctaMatchedRules: matchedRules(cta)
      };
    });
    console.log("THEME DEBUG", theme, JSON.stringify(themeDebug));  }
  const result = await page.evaluate(async tags => {
    return await window.axe.run(document, {
      runOnly: { type: "tag", values: tags }
    });
  }, TAGS);
  report.scans += 1;
  for (const violation of result.violations) {
    report.violations.push({
      route, theme, viewport,
      id: violation.id,
      impact: violation.impact || "unknown",
      help: violation.help,
      description: violation.description,
      helpUrl: violation.helpUrl,
      nodes: violation.nodes.slice(0, 12).map(node => ({
        target: node.target,
        summary: node.failureSummary || ""
      }))
    });
  }
  console.log(
    "A11Y",
    route,
    theme,
    viewport,
    "violations=" + result.violations.length,
    "passes=" + result.passes.length,
    "incomplete=" + result.incomplete.length
  );
}

try {
  for (const route of routes) {
    try {
      const response = await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
      if (!response || !response.ok()) {
        failures.push(route + " returned HTTP " + (response ? response.status() : "no response"));
        continue;
      }
      // Wait for the shared theme stylesheet's CSSOM to be populated before
      // measuring colour contrast. A CSSStyleSheet object can appear in
      // document.styleSheets while its network response is still loading.
      await page.waitForFunction(() => {
        const link = document.querySelector('link[rel="stylesheet"][href*="ease-theme-system.css"]');
        if (!link) return false;
        return Array.from(document.styleSheets).some(sheet => {
          if (sheet.href !== link.href || sheet.disabled) return false;
          try {
            return Boolean(sheet.cssRules && sheet.cssRules.length > 0);
          } catch {
            return false;
          }
        });
      }, null, { timeout: 20000 });
      await page.waitForTimeout(150);
      await page.waitForFunction(() => document.querySelector(".ease-skip-link"), null, { timeout: 15000 });
      await page.addScriptTag({ path: axePath });
      await page.waitForTimeout(100);
      report.routes.push(route);
      await checkKeyboardNavigation(route);
      await page.evaluate(() => {
        document.body.classList.remove("dark", "midnight", "theme-midnight");
      });
      await scan(route, "light", "desktop");

      if (PRIORITY.has(route)) {
        for (const theme of [
          { name: "dark", classes: ["dark"] },
          { name: "midnight", classes: ["midnight", "theme-midnight"] }
        ]) {
          await page.evaluate(classes => {
            document.body.classList.remove("dark", "midnight", "theme-midnight");
            classes.forEach(name => document.body.classList.add(name));
          }, theme.classes);
          await scan(route, theme.name, "desktop");
        }
      }

      if (MOBILE_PRIORITY.has(route)) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(() => {
          document.body.classList.remove("dark", "midnight", "theme-midnight");
        });
        await scan(route, "light", "mobile");
        await page.setViewportSize({ width: 1440, height: 900 });
      }
    } catch (error) {
      failures.push(route + " accessibility scan failed: " + (error?.message || String(error)));
      console.error("A11Y PAGE ERROR", route, error?.message || String(error));
    }
  }
} finally {
  await browser.close();
}

report.pageFailures = failures;
report.summary = report.violations.reduce((summary, item) => {
  summary[item.impact] = (summary[item.impact] || 0) + 1;
  return summary;
}, {});
fs.mkdirSync(path.join(process.cwd(), "artifacts"), { recursive: true });
fs.writeFileSync(path.join(process.cwd(), "artifacts", "accessibility-report.json"), JSON.stringify(report, null, 2));
console.log("ACCESSIBILITY SUMMARY", JSON.stringify({
  routes: report.routes.length,
  scans: report.scans,
  keyboardChecks: report.keyboardChecks.length,
  failedKeyboardChecks: report.keyboardChecks.filter(item => !item.passed).length,
  violations: report.violations.length,
  byImpact: report.summary,
  pageFailures: failures.length
}));

const blocking = report.violations.filter(item => item.impact === "critical" || item.impact === "serious");
if (blocking.length || failures.length) {
  console.error("Accessibility gate failed: critical/serious axe violations or page failures remain.");
  process.exitCode = 1;
}
