// Idempotently cache-bust shared assets and keep the theme stylesheet after legacy inline page styles.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const excluded = new Set([".git", "node_modules", "dist", "firebase-release", ".firebase"]);
// Bump this map when a shared asset changes to invalidate page/CDN caches.
const versions = {
  "ease-ai-assistant.css": "20261212-a11y-v3",
  "ease-ai-assistant.js": "20261214-self-ai-compliance-v4",
  "ease-theme-system.css": "uiverse-global-refresh-20261227-v1",
  "ease-site-loader.css": "uiverse-globe-loader-20261227-v1",
  "ease-site-loader.js": "uiverse-globe-loader-20261227-v1",
  "favicon.svg": "20261224-brand-v1",
  "favicon-96.png": "20261224-brand-v1",
  "ease-nav-search.js": "nav-search-20261226-tablet-menu-v4",
  "ease-document-intake.js": "20261212-doc-intake-v2",
  "ease-form-handler.js": "20261214-success-popup-v1",
  "ease-privacy-consent.js": "20261222-privacy-choice-v2",
  "heading-search-index.js": "nav-search-20261226-service-scopes-v3"
};
const assetPattern = new RegExp(String.raw`(href|src)=("|')([./]*)(ease-ai-assistant[.]css|ease-ai-assistant[.]js|ease-theme-system[.]css|ease-site-loader[.]css|ease-site-loader[.]js|ease-nav-search[.]js|heading-search-index[.]js|ease-document-intake[.]js|ease-form-handler[.]js|ease-privacy-consent[.]js|favicon[.]svg|favicon-96[.]png)(?:[?][^"']*)?\2`, "g");
let scanned = 0;
let changed = 0;
let replacements = 0;

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!excluded.has(entry.name)) walk(path.join(directory, entry.name));
      continue;
    }
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".html")) continue;
    const filePath = path.join(directory, entry.name);
    scanned += 1;
    const before = fs.readFileSync(filePath, "utf8");
    let fileReplacements = 0;
    let after = before.replace(assetPattern, (match, attr, quote, prefix = "", filename) => {
      fileReplacements += 1;
      return attr + "=" + quote + prefix + filename + "?build=" + versions[filename] + quote;
    });

    // Remove any existing loader references before reinserting them once, making
    // this asset refresh safe to rerun on the same tree.
    let removedLoaderCss = 0;
    let removedLoaderJs = 0;
    after = after.replace(/<link\\b(?=[^>]*\\bhref=["'][./]*ease-site-loader[.]css(?:[?][^"']*)?["'])[^>]*>\\s*/gi, () => {
      removedLoaderCss += 1;
      return "";
    });
    after = after.replace(/<script\\b(?=[^>]*\\bsrc=["'][./]*ease-site-loader[.]js(?:[?][^"']*)?["'])[^>]*>\\s*<\\/script\\s*>\\s*/gi, () => {
      removedLoaderJs += 1;
      return "";
    });

    // Older pages contain inline <style> elements inside <body>, where they
    // currently appear after head styles and override the shared theme tokens.
    // Move those existing blocks (unchanged) into <head>, preserving their order,
    // then place the shared theme stylesheet last so it wins the intended cascade.
    const themeLinkPattern = /<link\b(?=[^>]*\bhref=["'][./]*ease-theme-system[.]css(?:[?][^"']*)?["'])[^>]*>\s*/gi;
    let removedThemeLinks = 0;
    after = after.replace(themeLinkPattern, () => {
      removedThemeLinks += 1;
      return "";
    });

    const headClose = after.toLowerCase().lastIndexOf("</head>");
    const bodyOpen = after.toLowerCase().indexOf("<body", headClose);
    const bodyOpenEnd = bodyOpen >= 0 ? after.indexOf(">", bodyOpen) : -1;
    const bodyClose = after.toLowerCase().lastIndexOf("</body>");
    if (headClose < 0 || bodyOpenEnd < 0 || bodyClose < bodyOpenEnd) {
      throw new Error("Cannot normalise inline styles for " + filePath + ": expected head/body landmarks were not found.");
    }

    const bodyContent = after.slice(bodyOpenEnd + 1, bodyClose);
    const bodyStyles = [];
    const bodyStylePattern = /<style\b[^>]*>[\s\S]*?<\/style\s*>/gi;
    const cleanBodyContent = bodyContent.replace(bodyStylePattern, styleBlock => {
      bodyStyles.push(styleBlock);
      return "";
    });

    // Keep the standalone 404 canvas dark and independent from the shared theme cascade.
    // The separate loader assets are intentionally added to every page, including 404.
    const isStandalone404 = path.basename(filePath).toLowerCase() === "404.html";
    const relativeThemePath = path.relative(path.dirname(filePath), path.join(root, "ease-theme-system.css")).split(path.sep).join("/") || "ease-theme-system.css";
    const relativeLoaderCssPath = path.relative(path.dirname(filePath), path.join(root, "ease-site-loader.css")).split(path.sep).join("/") || "ease-site-loader.css";
    const relativeLoaderJsPath = path.relative(path.dirname(filePath), path.join(root, "ease-site-loader.js")).split(path.sep).join("/") || "ease-site-loader.js";
    const themeLink = isStandalone404 ? "" :
      '<link rel="stylesheet" href="' + relativeThemePath + "?build=" +
      versions["ease-theme-system.css"] + '">';
    const loaderCssLink =
      '<link rel="stylesheet" href="' + relativeLoaderCssPath + "?build=" +
      versions["ease-site-loader.css"] + '">';
    const loaderScript =
      '<script defer src="' + relativeLoaderJsPath + "?build=" +
      versions["ease-site-loader.js"] + '"></script>';

    const headWithStyles = after.slice(0, headClose) +
      (bodyStyles.length ? "\n" + bodyStyles.join("\n") + "\n" : "\n") +
      (themeLink ? themeLink + "\n" : "") +
      loaderCssLink + "\n" + loaderScript + "\n" +
      after.slice(headClose, bodyOpenEnd + 1);
    after = headWithStyles + cleanBodyContent + after.slice(bodyClose);
    fileReplacements += Math.max(1, removedThemeLinks) + bodyStyles.length +
      (themeLink ? 1 : 0) + removedLoaderCss + removedLoaderJs + 2;
    if (after !== before) {
      fs.writeFileSync(filePath, after);
      changed += 1;
      replacements += fileReplacements;
    }
  }
}

walk(root);
console.log(JSON.stringify({ scannedHtmlFiles: scanned, changedHtmlFiles: changed, assetReferencesUpdated: replacements }));
