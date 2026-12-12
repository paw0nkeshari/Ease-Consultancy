// Idempotently cache-bust the shared website assets across every HTML page.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const excluded = new Set([".git", "node_modules", "dist", "firebase-release", ".firebase"]);
const versions = {
  "ease-ai-assistant.css": "20261212-a11y-v3",
  "ease-ai-assistant.js": "20261212-a11y-v3",
  "ease-theme-system.css": "20261212-a11y-v7",
  "ease-nav-search.js": "nav-search-20261212-a11y-v3",
  "heading-search-index.js": "nav-search-20261212-a11y-v3"
};
const assetPattern = new RegExp(String.raw`(href|src)=("|')([./]*)(ease-ai-assistant[.]css|ease-ai-assistant[.]js|ease-theme-system[.]css|ease-nav-search[.]js|heading-search-index[.]js)(?:[?][^"']*)?\2`, "g");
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

    // Place the shared theme layer last in <head>, after any page-local styles.
    // This gives the semantic tokens the final cascade word without invalid body links.
    const themeLinkPattern = /<link\b(?=[^>]*\bhref=["'][./]*ease-theme-system[.]css(?:[?][^"']*)?["'])[^>]*>\s*/gi;
    let removedThemeLinks = 0;
    after = after.replace(themeLinkPattern, () => {
      removedThemeLinks += 1;
      return "";
    });
    const relativeThemePath = path.relative(path.dirname(filePath), path.join(root, "ease-theme-system.css")).split(path.sep).join("/") || "ease-theme-system.css";
    const themeLink = '<link rel="stylesheet" href="' + relativeThemePath + '?build=' +
      versions["ease-theme-system.css"] + '">';
    const closingHeadIndex = after.toLowerCase().lastIndexOf("</head>");
    if (closingHeadIndex < 0) {
      throw new Error("Cannot place the shared theme stylesheet last in head: " + filePath + " has no closing </head> tag.");
    }
    after = after.slice(0, closingHeadIndex) + themeLink + after.slice(closingHeadIndex);
    fileReplacements += Math.max(1, removedThemeLinks) + 1;
    if (after !== before) {
      fs.writeFileSync(filePath, after);
      changed += 1;
      replacements += fileReplacements;
    }
  }
}

walk(root);
console.log(JSON.stringify({ scannedHtmlFiles: scanned, changedHtmlFiles: changed, assetReferencesUpdated: replacements }));
