// Idempotently cache-bust shared assets and keep the theme stylesheet after legacy inline page styles.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const excluded = new Set([".git", "node_modules", "dist", "firebase-release", ".firebase"]);
// Bump this map when a shared asset changes to invalidate page/CDN caches.
const versions = {
  "ease-ai-assistant.css": "20261212-a11y-v3",
  "ease-ai-assistant.js": "20261214-self-ai-compliance-v4",
  "ease-theme-system.css": "20261214-a11y-v17",
  "ease-nav-search.js": "nav-search-20261220-primary-menu-v1",
  "ease-document-intake.js": "20261212-doc-intake-v2",
  "ease-form-handler.js": "20261214-success-popup-v1",
  "heading-search-index.js": "nav-search-20261220-owner-hidden-v1"
};
const assetPattern = new RegExp(String.raw`(href|src)=("|')([./]*)(ease-ai-assistant[.]css|ease-ai-assistant[.]js|ease-theme-system[.]css|ease-nav-search[.]js|heading-search-index[.]js|ease-document-intake[.]js|ease-form-handler[.]js)(?:[?][^"']*)?\2`, "g");
let scanned = 0;
let changed = 0;
let replacements = 0;

let navigationPagesUpdated = 0;

const primaryNavigationItems = [
  ["Home", "index.html"],
  ["Services", "services.html"],
  ["Calculator", "finance.html"],
  ["About Us", "about.html"],
  ["Business Updates", "updates.html"],
  ["Contact Us", "contact.html"]
];
const primaryNavigationHrefs = new Set(primaryNavigationItems.map(([, href]) => href));

function normalizePrimaryNavigation(html, filePath) {
  const navListPattern = /<ul\\b(?=[^>]*\\bid=["']navLinks["'])[^>]*>[\\s\\S]*?<\\/ul>/i;
  return html.replace(navListPattern, listMarkup => {
    const openingTag = listMarkup.match(/^<ul\\b[^>]*>/i)?.[0];
    if (!openingTag) return listMarkup;

    const activeMatch = listMarkup.match(
      /<a\\b(?=[^>]*(?:\\bclass=["'][^"']*\\bactive\\b|aria-current=["']page["']))(?=[^>]*\\bhref=["']([^"']+)["'])[^>]*>/i
    );
    const currentPage = path.posix.basename(filePath).toLowerCase();
    const pageActiveMap = {
      "index.html": "index.html",
      "services.html": "services.html",
      "finance.html": "finance.html",
      "finance and loan.html.html": "finance.html",
      "about.html": "about.html",
      "updates.html": "updates.html",
      "contact.html": "contact.html",
      "consultation-availability.html": "contact.html"
    };
    let activeHref = pageActiveMap[currentPage] || (activeMatch?.[1] || "").trim();
    if (!primaryNavigationHrefs.has(activeHref)) activeHref = "";

    const submitItem = listMarkup.match(/<li\\b[^>]*class=["'][^"']*ease-submit-documents-item[^"']*["'][^>]*>[\\s\\S]*?<\\/li>/i)?.[0] || "";
    const searchItem = listMarkup.match(/<li\\b[^>]*class=["'][^"']*ease-nav-search-item[^"']*["'][^>]*>[\\s\\S]*?<\\/li>/i)?.[0] || "";
    const modeToggleItem = listMarkup.match(
      /<li\\b[^>]*>(?:(?!<li\\b)[\\s\\S])*?id=["']modeToggle["'](?:(?!<li\\b)[\\s\\S])*?<\\/li>/i
    )?.[0] || "";

    const navItems = primaryNavigationItems.map(([label, href]) => {
      const active = href === activeHref ? ' aria-current="page" class="active"' : "";
      return '<li><a' + active + ' href="' + href + '">' + label + "</a></li>";
    });
    const utilityItems = [submitItem, searchItem, modeToggleItem].filter(Boolean);
    return openingTag + "\\n" + navItems.concat(utilityItems).join("\\n") + "\\n</ul>";
  });
}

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

    const relativeThemePath = path.relative(path.dirname(filePath), path.join(root, "ease-theme-system.css")).split(path.sep).join("/") || "ease-theme-system.css";
    const themeLink = '<link rel="stylesheet" href="' + relativeThemePath + '?build=' +
      versions["ease-theme-system.css"] + '">';

    const headWithStyles = after.slice(0, headClose) +
      (bodyStyles.length ? "\n" + bodyStyles.join("\n") + "\n" : "\n") +
      themeLink + "\n" + after.slice(headClose, bodyOpenEnd + 1);
    after = headWithStyles + cleanBodyContent + after.slice(bodyClose);
    fileReplacements += Math.max(1, removedThemeLinks) + bodyStyles.length + 1;
    const beforeNavigation = after;
    after = normalizePrimaryNavigation(after, filePath);
    if (after !== beforeNavigation) navigationPagesUpdated += 1;

    if (after !== before) {
      fs.writeFileSync(filePath, after);
      changed += 1;
      replacements += fileReplacements;
    }
  }
}

walk(root);
console.log(JSON.stringify({ scannedHtmlFiles: scanned, changedHtmlFiles: changed, assetReferencesUpdated: replacements, navigationPagesUpdated }));
