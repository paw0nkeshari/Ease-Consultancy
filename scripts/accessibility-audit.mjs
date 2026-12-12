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
  "/Owner%20Profile%20Page.html", "/privacy-policy.html",
  "/terms-and-conditions.html", "/15cb-certificate.html",
  "/gst-registration-return-filing.html", "/loan-assistance.html"
]);
const MOBILE_PRIORITY = new Set([
  "/", "/contact.html", "/career.html", "/consultation-availability.html",
  "/finance.html", "/Owner%20Profile%20Page.html", "/services.html"
]);
const failures = [];
const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  target: "WCAG 2.2 AA plus axe-core best-practice rules",
  routes: [],
  scans: 0,
  violations: []
};

const sitemap = fs.readFileSync(path.join(process.cwd(), "sitemap.xml"), "utf8");
const routes = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/gi)]
  .map(match => new URL(match[1].replaceAll("&amp;", "&")))
  .filter(url => url.origin === BASE && (url.pathname === "/" || /\.html?$/i.test(url.pathname)))
  .map(url => url.pathname)
  .filter((route, index, all) => all.indexOf(route) === index)
  .sort((a, b) => a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b));

if (!routes.length) throw new Error("No same-origin HTML routes were found in sitemap.xml.");

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.setDefaultNavigationTimeout(30000);
page.setDefaultTimeout(10000);

async function scan(route, theme, viewport) {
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
      await page.addScriptTag({ path: axePath });
      await page.waitForTimeout(120);
      report.routes.push(route);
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
  violations: report.violations.length,
  byImpact: report.summary,
  pageFailures: failures.length
}));

const blocking = report.violations.filter(item => item.impact === "critical" || item.impact === "serious");
if (blocking.length || failures.length) {
  console.error("Accessibility gate failed: critical/serious axe violations or page failures remain.");
  process.exitCode = 1;
}
