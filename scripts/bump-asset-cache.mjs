// Idempotently cache-bust shared assets and keep the theme stylesheet after legacy inline page styles.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const excluded = new Set([".git", "node_modules", "dist", "firebase-release", ".firebase"]);
// Bump this map when a shared asset changes to invalidate page/CDN caches.
const versions = {
  "ease-ai-assistant.css": "20261212-a11y-v3",
  "ease-ai-assistant.js": "20261214-self-ai-compliance-v4",
  "ease-theme-system.css": "20261231-uiverse-tablet-contrast-v2",
  "favicon.svg": "20261224-brand-v1",
  "favicon-96.png": "20261224-brand-v1",
  "ease-nav-search.js": "nav-search-20261231-globe-loader-v2",
  "ease-document-intake.js": "20261212-doc-intake-v2",
  "ease-form-handler.js": "20261214-success-popup-v1",
  "ease-privacy-consent.js": "20261231-privacy-choice-language-v3",
  "ease-language-switch.js": "20261231-bilingual-v1",
  "heading-search-index.js": "nav-search-20261226-service-scopes-v3"
};
const assetPattern = new RegExp(String.raw`(href|src)=("|')([./]*)(ease-ai-assistant[.]css|ease-ai-assistant[.]js|ease-theme-system[.]css|ease-nav-search[.]js|heading-search-index[.]js|ease-document-intake[.]js|ease-form-handler[.]js|ease-privacy-consent[.]js|ease-language-switch[.]js|favicon[.]svg|favicon-96[.]png)(?:[?][^"']*)?\2`, "g");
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
    // Its privacy-consent asset is still versioned by the common replacement above.
    const isStandalone404 = path.basename(filePath).toLowerCase() === "404.html";
    const relativeThemePath = path.relative(path.dirname(filePath), path.join(root, "ease-theme-system.css")).split(path.sep).join("/") || "ease-theme-system.css";
    const themeLink = isStandalone404 ? "" :
      '<link rel="stylesheet" href="' + relativeThemePath + "?build=" +
      versions["ease-theme-system.css"] + '">';

    const headWithStyles = after.slice(0, headClose) +
      (bodyStyles.length ? "\n" + bodyStyles.join("\n") + "\n" : (themeLink ? "\n" : "")) +
      (themeLink ? themeLink + "\n" : "") + after.slice(headClose, bodyOpenEnd + 1);
    after = headWithStyles + cleanBodyContent + after.slice(bodyClose);
    fileReplacements += Math.max(1, removedThemeLinks) + bodyStyles.length + (themeLink ? 1 : 0);
    if (after !== before) {
      fs.writeFileSync(filePath, after);
      changed += 1;
      replacements += fileReplacements;
    }
  }
}

walk(root);
console.log(JSON.stringify({ scannedHtmlFiles: scanned, changedHtmlFiles: changed, assetReferencesUpdated: replacements }));
