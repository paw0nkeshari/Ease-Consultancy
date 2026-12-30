import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const FAILURES = [];
const EMAIL_HIDDEN_SELECTORS = [
  'a[href^="mailto:" i]',
  "#ease-contact-cta .ease-email",
  ".email-contact-publishing",
  "#emailAddresses",
  ".contact-email-list",
  '.topbar-contact[href^="mailto:" i]'
];
const WARNINGS = [];

function walk(dir, prefix = "") {
  const output = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".git", "node_modules", ".github"].includes(entry.name)) continue;
    const absolute = path.join(dir, entry.name);
    const relative = path.posix.join(prefix, entry.name);
    if (entry.isDirectory()) output.push(...walk(absolute, relative));
    else if (entry.isFile()) output.push(relative);
  }
  return output;
}

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), "utf8");
}

function attr(tag, name) {
  const attributes = [...tag.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)];
  const match = attributes.find(entry => entry[1].toLowerCase() === name.toLowerCase());
  return match ? (match[2] ?? match[3]) : "";
}

function tags(html, name) {
  return [...html.matchAll(new RegExp("<" + name + "\\b[^>]*>", "gi"))].map(match => match[0]);
}

function navLinksBlock(html) {
  const opening = /<ul\b[^>]*\bid\s*=\s*(['"])navLinks\1[^>]*>/i.exec(html);
  if (!opening) return "";
  const tagPattern = /<\/?ul\b[^>]*>/gi;
  tagPattern.lastIndex = opening.index + opening[0].length;
  let depth = 1;
  let token;
  while ((token = tagPattern.exec(html))) {
    if (/^<\//.test(token[0])) depth -= 1;
    else if (!/\/\s*>$/.test(token[0])) depth += 1;
    if (depth === 0) return html.slice(opening.index, tagPattern.lastIndex);
  }
  return "";
}


function meta(html, key, value) {
  return tags(html, "meta").find(tag => attr(tag, key).toLowerCase() === value.toLowerCase()) || "";
}

function isExternal(url) {
  const value = String(url).toLowerCase();
  return ["http:", "https:", "mailto:", "tel:", "javascript:", "data:", "blob:", "sms:", "geo:", "//"]
    .some(prefix => value.startsWith(prefix));
}

function decodePath(value) {
  try { return decodeURIComponent(value); }
  catch { return value; }
}

function resolveLocalTarget(currentPage, rawUrl) {
  const clean = rawUrl.trim();
  if (!clean || isExternal(clean)) return null;
  if (clean.startsWith("#")) {
    return { file: currentPage, fragment: decodePath(clean.slice(1)) };
  }
  const withoutQuery = clean.split(/[?#]/, 1)[0];
  if (!withoutQuery) {
    const hash = clean.includes("#") ? clean.split("#").pop() : "";
    return { file: currentPage, fragment: decodePath(hash) };
  }
  const decoded = decodePath(withoutQuery.replace(/&amp;/g, "&"));
  let target = decoded.startsWith("/")
    ? decoded.replace(/^\/+/, "")
    : path.posix.normalize(path.posix.join(path.posix.dirname(currentPage), decoded));
  if (target === "" || target === ".") target = "index.html";
  if (target.endsWith("/")) target += "index.html";
  const fragment = clean.includes("#") ? decodePath(clean.split("#").pop()) : "";
  return { file: target, fragment };
}

function canonicalExpected(file) {
  return file === "index.html"
    ? "https://easeconsultancy.in/"
    : "https://easeconsultancy.in/" + encodeURIComponent(file).replace(/%2F/gi, "/");
}

function main() {
  const allFiles = walk(ROOT);
  const allSet = new Set(allFiles);
  const htmlPages = allFiles.filter(file => /\.html?$/i.test(file)).sort();
  const indexablePages = htmlPages.filter(file => !["404.html", "thank-you.html", "Owner Profile Page.html"].includes(file));
  const indexedFiles = new Set(indexablePages);
  const idMap = new Map();
  const htmlMap = new Map();

  if (!allSet.has("index.html")) FAILURES.push("Root index.html is missing.");
  if (!allSet.has("sitemap.xml")) FAILURES.push("sitemap.xml is missing.");
  if (!allSet.has("robots.txt")) FAILURES.push("robots.txt is missing.");
  if (!allSet.has("404.html")) FAILURES.push("Custom 404.html is missing.");
  if (!allSet.has("thank-you.html")) FAILURES.push("Form thank-you fallback page is missing.");
  if (!allSet.has("favicon.svg")) FAILURES.push("Site-wide SVG favicon is missing.");
  if (!allSet.has("favicon-96.png")) FAILURES.push("Google-compatible 96px PNG favicon is missing.");
  if (!allSet.has("assets/ease-consultancy-logo.webp")) FAILURES.push("Official Ease Consultancy logo asset is missing.");
  if (allSet.has("assets/ease-consultancy-logo.webp")) {
    const logoBytes = fs.readFileSync(path.join(ROOT, "assets/ease-consultancy-logo.webp"));
    const isWebp = logoBytes.length > 12 &&
      logoBytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      logoBytes.subarray(8, 12).toString("ascii") === "WEBP";
    if (!isWebp) FAILURES.push("Official logo asset must contain a valid RIFF/WEBP image, not merely use a .webp filename.");
  }
  if (!allSet.has("ease-privacy-consent.js")) FAILURES.push("Privacy-choice notice script is missing.");
  if (!allSet.has("ease-language-switch.js")) FAILURES.push("English/Hindi language-switch script is missing.");

  const rbiUpdatesPage = read("updates.html");
  if (!rbiUpdatesPage.includes("RBI releases the Financial Stability Report, December 2026") ||
      !rbiUpdatesPage.includes("Press Release 2026-2027/1810") ||
      !rbiUpdatesPage.includes("2026-2027/1800") ||
      !rbiUpdatesPage.includes("DRAFT — COMMENTS INVITED") ||
      !rbiUpdatesPage.includes("19 Jan 2027") ||
      !rbiUpdatesPage.includes("not a final operative amendment") ||
      !rbiUpdatesPage.includes("Last checked: 30 Dec 2026")) {
    FAILURES.push("Official RBI update cards must include the 30 December FSR and clearly marked 29 December NBFC consultation draft.");
  }
  if ((rbiUpdatesPage.match(/<article\b[^>]*class=["']update-row["'][^>]*>/g) || []).length !== 18) {
    FAILURES.push("Business updates page must contain 18 update cards after the new RBI entries are added.");
  }

  if (!allSet.has("scripts/language-switch-browser-qa.mjs")) FAILURES.push("English/Hindi browser QA script is missing.");
  if (!allSet.has("ease-form-handler.js")) FAILURES.push("Shared form handler is missing.");
  if (!allSet.has("ease-enquiry-context.js")) FAILURES.push("Shared enquiry-context helper is missing.");
  if (allSet.has("404.html")) {
    const standalone404 = read("404.html");
    if (/href=["\'][^"\']*ease-theme-system[.]css/i.test(standalone404)) {
      FAILURES.push("Standalone Connection Lost 404 must not import the shared theme stylesheet.");
    }
    if (!standalone404.includes("ease-privacy-consent.js?build=20261231-privacy-choice-language-v3")) {
      FAILURES.push("Standalone Connection Lost 404 is missing the current privacy-consent asset version.");
    }
    if (!standalone404.includes("--bg:#071b17") || !/Connection lost[.]<br>Destination not found[.]/i.test(standalone404)) {
      FAILURES.push("Standalone Connection Lost 404 is missing its self-contained dark canvas or recovery message.");
    }
  }

  for (const file of htmlPages) {
    const html = read(file);
    const primaryNav = navLinksBlock(html);
    if (primaryNav && /href\s*=\s*["'][^"']*Owner(?:%20|\s)Profile(?:%20|\s)Page\.html/i.test(primaryNav)) {
      FAILURES.push(file + " contains the retired About Owner link in primary navigation.");
    }
    if (html.includes("<section <div")) FAILURES.push(file + " contains a malformed section opening tag.");
    if (indexablePages.includes(file) || ["404.html", "thank-you.html"].includes(file)) {
      const hasIcon = tags(html, "link").some(tag => attr(tag, "rel").toLowerCase().split(/\s+/).includes("icon"));
      if (!hasIcon) FAILURES.push(file + " is missing the site favicon link.");
    }
    for (const imageTag of html.match(/<img\b[^>]*>/gi) || []) {
      if (!/\balt\s*=\s*(?:"[^"]*"|'[^']*')/i.test(imageTag)) {
        FAILURES.push(file + " contains an image without an alt attribute: " + imageTag.slice(0, 140));
      }
    }
    htmlMap.set(file, html);
    const ids = [...html.matchAll(/\bid\s*=\s*(["'])(.*?)\1/gi)].map(match => match[2]).filter(id => !/[${}]/.test(id));
    const idSet = new Set();
    const duplicates = new Set();
    for (const id of ids) {
      if (idSet.has(id)) duplicates.add(id);
      idSet.add(id);
    }
    if (duplicates.size) FAILURES.push(file + " has duplicate IDs: " + [...duplicates].join(", "));
    idMap.set(file, idSet);

    for (const match of html.matchAll(/\b(?:href|src|action|poster)\s*=\s*(["'])(.*?)\1/gi)) {
      const target = resolveLocalTarget(file, match[2]);
      if (!target) continue;
      if (!allSet.has(target.file)) {
        FAILURES.push(file + " has missing local target: " + match[2] + " -> " + target.file);
        continue;
      }

    }
  }

  // Validate fragments after every page ID set has been loaded.
  for (const [file, html] of htmlMap) {
    for (const match of html.matchAll(/\b(?:href|src|action|poster)\s*=\s*(["'])(.*?)\1/gi)) {
      const target = resolveLocalTarget(file, match[2]);
      if (target && target.fragment && idMap.has(target.file) && !idMap.get(target.file).has(target.fragment)) {
        FAILURES.push(file + " links to missing fragment: " + match[2]);
      }
    }
  }

  const sharedThemeCss = read("ease-theme-system.css");
  for (const selector of EMAIL_HIDDEN_SELECTORS) {
    if (!sharedThemeCss.includes(selector)) {
      FAILURES.push("Shared theme CSS is missing public-email suppression selector: " + selector);
    }
  }

  for (const file of indexablePages) {
    const html = htmlMap.get(file);
    if (!html.includes("ease-theme-system.css")) {
      FAILURES.push(file + " is missing the shared stylesheet that temporarily hides public email routes.");
    }
    if (/"email"\s*:\s*"[^"]+@/i.test(html)) {
      FAILURES.push(file + " still publishes a contact email in structured data.");
    }
    const visibleHtmlText = html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script\b[^>]*>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style\b[^>]*>/gi, " ")
      .replace(/<a\b(?=[^>]*\bhref=["']mailto:)[^>]*>[\s\S]*?<\/a>/gi, " ")
      .replace(/<[^>]+>/g, " ");
    if (/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(visibleHtmlText)) {
      FAILURES.push(file + " still displays a plain-text email address.");
    }
    const hasPrivacyChoicesLoader =
      html.includes("ease-nav-search.js?build=nav-search-20261231-globe-loader-v2") ||
      html.includes("ease-nav-search.js?build=nav-search-20261226-tablet-menu-v4") ||
      html.includes("ease-nav-search.js?build=nav-search-20261222-privacy-choice-v1") ||
      html.includes("ease-nav-search.js?build=nav-search-20261222-privacy-choice-v2") ||
      html.includes("ease-privacy-consent.js?build=20261222-privacy-choice-v1") ||
      html.includes("ease-privacy-consent.js?build=20261231-privacy-choice-language-v3");
    if (!hasPrivacyChoicesLoader) {
      FAILURES.push(file + " is missing the site-wide privacy choices script.");
    }
    if (!/<main\b/i.test(html)) FAILURES.push(file + " is missing the main content landmark.");
    const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    if (!titleMatch || !titleMatch[1].replace(/<[^>]+>/g, "").trim()) FAILURES.push(file + " is missing a page title.");

    const descriptionTag = meta(html, "name", "description");
    const description = attr(descriptionTag, "content").trim();
    if (!description) FAILURES.push(file + " is missing a meta description.");
    else if (description.length < 55 || description.length > 180) WARNINGS.push(file + " meta description is " + description.length + " characters.");

    const viewport = meta(html, "name", "viewport");
    if (!viewport) FAILURES.push(file + " is missing the mobile viewport meta tag.");

    const canonicalTag = tags(html, "link").find(tag => attr(tag, "rel").toLowerCase().split(/\s+/).includes("canonical")) || "";
    const canonical = attr(canonicalTag, "href");
    if (!canonical) FAILURES.push(file + " is missing a canonical URL.");
    else if (canonical !== canonicalExpected(file)) FAILURES.push(file + " canonical does not match its public URL: " + canonical);

    const ogImageTag = meta(html, "property", "og:image");
    const ogImage = attr(ogImageTag, "content");
    if (!ogImage || !/^https:\/\//i.test(ogImage)) FAILURES.push(file + " is missing an absolute HTTPS og:image.");
    else {
      const imageUrl = new URL(ogImage);
      if (imageUrl.hostname === "easeconsultancy.in") {
        const imagePath = decodePath(imageUrl.pathname.replace(/^\/+/, ""));
        if (!allSet.has(imagePath)) FAILURES.push(file + " points to missing og:image asset: " + ogImage);
      }
    }

    const ogTitle = meta(html, "property", "og:title");
    const ogDescription = meta(html, "property", "og:description");
    const twitterCard = meta(html, "name", "twitter:card");
    if (!ogTitle) FAILURES.push(file + " is missing og:title.");
    if (!ogDescription) FAILURES.push(file + " is missing og:description.");
    if (!twitterCard) FAILURES.push(file + " is missing twitter:card.");

    if (/noindex/i.test(attr(meta(html, "name", "robots"), "content"))) {
      FAILURES.push(file + " is marked noindex but is expected to be in the sitemap.");
    }
  }

  for (const file of ["404.html", "thank-you.html", "Owner Profile Page.html"]) {
    if (!htmlMap.has(file)) continue;
    if (!/noindex,\s*nofollow/i.test(attr(meta(htmlMap.get(file), "name", "robots"), "content"))) {
      FAILURES.push(file + " should be noindex, nofollow.");
    }
  }

  const ownerRedirect = htmlMap.get("Owner Profile Page.html");
  if (
    !ownerRedirect ||
    !ownerRedirect.includes('http-equiv="refresh"') ||
    !ownerRedirect.includes('content="0; url=about.html"') ||
    !ownerRedirect.includes('name="robots" content="noindex, nofollow"')
  ) {
    FAILURES.push("Unpublished owner URL must redirect to about.html and remain noindex, nofollow.");
  }

  const sitemap = read("sitemap.xml");
  const locations = [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)]
    .map(match => match[1].replace(/&amp;/g, "&").trim())
    .filter(Boolean);
  const sitemapFiles = new Set();
  for (const location of locations) {
    let url;
    try { url = new URL(location); }
    catch { FAILURES.push("Invalid sitemap URL: " + location); continue; }
    if (url.hostname !== "easeconsultancy.in" || url.protocol !== "https:") {
      FAILURES.push("Unexpected sitemap host or protocol: " + location);
      continue;
    }
    const target = url.pathname === "/" ? "index.html" : decodePath(url.pathname.replace(/^\/+/, ""));
    if (!allSet.has(target)) FAILURES.push("Sitemap points to missing page: " + location);
    if (sitemapFiles.has(target)) FAILURES.push("Sitemap contains duplicate page: " + location);
    sitemapFiles.add(target);
  }
  for (const file of indexedFiles) {
    if (!sitemapFiles.has(file)) FAILURES.push("Indexable HTML page is missing from sitemap: " + file);
  }
  for (const file of sitemapFiles) {
    if (!indexedFiles.has(file)) FAILURES.push("Noindex or non-page file is present in sitemap: " + file);
  }

  const robots = read("robots.txt");
  const privacyNotice = read("ease-privacy-consent.js");
  const sharedNavigation = read("ease-nav-search.js");
  const languageScript = read("ease-language-switch.js");
  const policyText = read("privacy-policy.html");
  const headingIndexSource = read("heading-search-index.js");
  const cacheBumpSource = read("scripts/bump-asset-cache.mjs");
  const keywordPageCount = (sharedNavigation.match(/^\s*"[^"]+\.html"\s*:/gm) || []).length;
  if (keywordPageCount < 100 || !sharedNavigation.includes('rawSource.filter(entry => entry.file !== "Owner Profile Page.html")')) {
    FAILURES.push("Search must include curated page keywords across the public page set and exclude the legacy owner-profile URL.");
  }
  if (!privacyNotice.includes('["ease", "privacy", "choice"]') ||
      !privacyNotice.includes("Cloudflare Web Analytics is cookieless") ||
      !privacyNotice.includes("Essential only")) {
    FAILURES.push("Privacy-choice notice is missing its essential-storage explanation or preference control.");
  }
  if (!sharedNavigation.includes("ease-privacy-consent.js?build=20261231-privacy-choice-language-v3")) {
    FAILURES.push("Shared navigation does not load the cache-busted privacy-choice notice.");
  }


  if (!sharedNavigation.includes("normalizePrimaryNavigation") ||
      !sharedNavigation.includes('{ key: "contact", label: "Contact Us", href: "contact.html" }') ||
      !sharedNavigation.includes('currentFile === "consultation-availability.html" ? "contact"') ||
      !headingIndexSource.includes('delete window.EASE_HEADING_TITLES["Owner Profile Page.html"]') ||
      !headingIndexSource.includes('combined.includes("owner profile page.html")')) {
    FAILURES.push("Every page must use canonical primary navigation, preserve its utility controls and exclude the retired owner page from heading search.");
  }
  if (!sharedNavigation.includes("ease-language-switch.js?build=20261231-bilingual-v1") ||
      !languageScript.includes('const STORAGE_KEY = "ease-site-language"') ||
      !languageScript.includes("data-ease-language-switch") ||
      !languageScript.includes("aria-pressed") ||
      !languageScript.includes('document.documentElement.lang = "en"')) {
    FAILURES.push("Phase 1 English/Hindi switch must preserve a device preference and use accessible, section-level language labels.");
  }
  if (!languageScript.includes("भारत भर में अकाउंटिंग, GST और टैक्स सहायता") ||
      !languageScript.includes("भारत भर में ऑनलाइन माध्यम") ||
      /प्रयागराज में अकाउंटिंग|Civil Lines, Prayagraj|Uttar Pradesh|Allahabad/i.test(languageScript)) {
    FAILURES.push("Hindi homepage copy must preserve nationwide online service positioning.");
  }
  if (!privacyNotice.includes("selected website language") ||
      !privacyNotice.includes("language choice stays on this device") ||
      !policyText.includes("ease-site-language")) {
    FAILURES.push("Privacy notice and policy must disclose local storage of the selected website language.");
  }
  if (!cacheBumpSource.includes('"ease-language-switch.js": "20261231-bilingual-v1"') ||
      !cacheBumpSource.includes('"ease-privacy-consent.js": "20261231-privacy-choice-language-v3"')) {
    FAILURES.push("Shared asset cache version map is missing the bilingual/privacy versions.");
  }
  if (!read("ease-theme-system.css").includes("@media (min-width: 721px) and (max-width: 1100px)")) {
    FAILURES.push("Tablet navigation must collapse safely when the language control is present.");
  }
  const accessibleThemeCss = read("ease-theme-system.css");
  if (!accessibleThemeCss.includes("WCAG 2.2 AA remediation pass 2") ||
      !accessibleThemeCss.includes(".navbar .nav-links > li > a.active") ||
      !accessibleThemeCss.includes("button[data-filter][aria-pressed=\"true\"]") ||
      !accessibleThemeCss.includes("#serviceInterest option") ||
      !accessibleThemeCss.includes("#ease-bottom-quicklinks > a")) {
    FAILURES.push("Theme CSS is missing contrast safeguards for active navigation, update filters, service selection or floating quick links.");
  }

  const errorPage = htmlMap.get("404.html") || "";
  if (!/Connection lost/i.test(errorPage) || !/Destination not found/i.test(errorPage) ||
      !/ease-privacy-consent\.js/i.test(errorPage)) {
    FAILURES.push("Custom 404 page is missing the lost-connection experience or privacy choices.");
  }
  if (!/Sitemap:\s*https:\/\/easeconsultancy\.in\/sitemap\.xml/i.test(robots)) {
    FAILURES.push("robots.txt does not declare the canonical sitemap URL.");
  }

  for (const required of [
    "README.md", "SECURITY.md", "ease-ai-knowledge.json",
    "ease-ai-question-library.csv", "AI-SETUP-GUIDE.md",
    "SITE-MAINTENANCE-NOTES.md", "VALIDATION-REPORT.txt", "scripts", "owner.jpeg"
  ]) {
    if (!read("_config.yml").includes("- " + required)) {
      FAILURES.push("_config.yml must exclude " + required + " from the public Pages build.");
    }
  }

  const forms = [];
  for (const file of htmlPages) {
    const html = htmlMap.get(file);
    for (const match of html.matchAll(/<form\b[\s\S]*?<\/form>/gi)) {
      if (/formspree\.io\/f\//i.test(attr(match[0].slice(0, match[0].indexOf(">") + 1), "action"))) {
        forms.push({ file, html: match[0] });
      }
    }
  }
  for (const { file, html } of forms) {
    if (!/name=["']_gotcha["']/i.test(html)) FAILURES.push(file + " Formspree form is missing the spam honeypot.");
    if (!/name=["']_next["']/i.test(html)) FAILURES.push(file + " Formspree form is missing its thank-you fallback.");
    if (/data-ease-async=["']true["']/i.test(html) && !htmlMap.get(file).includes("ease-form-handler.js")) {
      FAILURES.push(file + " enables async form handling but does not load the shared handler.");
    }
  }
  const homePage = htmlMap.get("index.html") || "";
  const statisticsBlock = homePage.match(/<div class=["']visual-grid["'][\s\S]*?<\/div>\s*<p class=["']visual-stat-note["'][\s\S]*?<\/p>/i)?.[0] || "";
  for (const label of ["Online service coverage", "Consultations &amp; document exchange", "Defined service workflows"]) {
    if (!statisticsBlock.includes(label)) FAILURES.push("Homepage is missing a verified service-delivery fact: " + label);
  }
  if (!statisticsBlock || !statisticsBlock.includes("India-wide") ||
      !/We do not publish unverified client, project or success-rate totals/i.test(statisticsBlock) ||
      /12\+|500\+|150\+|98%/.test(statisticsBlock)) {
    FAILURES.push("Homepage must describe nationwide online delivery without unsupported client, project, experience or satisfaction totals.");
  }
  if (!/areaServed["']?\s*:\s*\{\s*"@type"\s*:\s*"Country",\s*"name"\s*:\s*"India"/i.test(homePage)) {
    FAILURES.push("Homepage structured data must identify India as the online service area.");
  }
  if (!sharedNavigation.includes("normalizeDuplicateServiceHeadings") ||
      !sharedNavigation.includes("h1TitleByFile")) {
    FAILURES.push("Shared navigation must normalise repeated service headings and filter duplicate H1 search hits.");
  }
  const aboutPage = htmlMap.get("about.html") || "";
  const regionLimitedMetadata = [...htmlMap.entries()].filter(([, body]) => {
    const title = (body.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const socialMetadata = [
      attr(meta(body, "name", "description"), "content"),
      attr(meta(body, "property", "og:title"), "content"),
      attr(meta(body, "property", "og:description"), "content"),
      attr(meta(body, "name", "twitter:title"), "content"),
      attr(meta(body, "name", "twitter:description"), "content")
    ].join(" ");
    return /\b(?:Uttar Pradesh|Prayagraj|Allahabad)\b/i.test(title + " " + socialMetadata);
  });
  if (regionLimitedMetadata.length) {
    FAILURES.push("Page titles and meta descriptions must not restrict service coverage to a city or state: " + regionLimitedMetadata.map(([name]) => name).join(", "));
  }
  if (/<div class=["']stat["']>\s*<strong>\s*\d+[+]?\s*<\/strong>/i.test(aboutPage)) {
    FAILURES.push("About page must not present structural counts as business-performance statistics.");
  }
  if (!/online consultations and document-based support are available to clients across India/i.test(aboutPage)) {
    FAILURES.push("About page must explain nationwide online service coverage.");
  }
  if (/<section\s+class=["']testimonials["']/i.test(homePage) ||
      /<section\s+class=["']testimonials["']/i.test(aboutPage) ||
      /Radhika Singh|Arjun Mehta|Rohan Mehta|Priya Nair|Aman Verma/.test(homePage + aboutPage)) {
    FAILURES.push("Public client testimonials must remain unpublished until source and permission are verified.");
  }
  if (/\b(?:date of birth|birth date|DOB)\b|\bage\s*[:#]/i.test(aboutPage)) {
    FAILURES.push("Public About page contains a date-of-birth or personal-age disclosure.");
  }
  if (allSet.has("archive/Owner Profile Page.html.txt")) {
    FAILURES.push("Archived owner profile source must not be present in the current public repository tree.");
  }
  const publicHtmlContent = htmlPages.map(file => htmlMap.get(file) || "").join("\n");
  if (/customized\s+CA(?:\s+and\s+business)?\s+solutions/i.test(publicHtmlContent)) {
    FAILURES.push("Public service pages contain unverified Chartered Accountant affiliation wording.");
  }
  const serviceOverlapPairs = [
    ["payroll-processing.html", "payroll-payslip-processing.html"],
    ["gst-audit.html", "gst-audit-annual-return.html"],
    ["professional-tax-compliance-review.html", "professional-tax-pt.html"],
    ["gst-services.html", "GST Services.html"],
    ["company-llp-services.html", "Company Services.html"],
    ["tally services.html", "tally-accounting-setup.html"],
    ["small services.html", "pan-tan-services.html"],
    ["Finance and Loan.html.html", "loan-assistance.html"]
  ];
  for (const [left, right] of serviceOverlapPairs) {
    const leftHtml = htmlMap.get(left) || "";
    const rightHtml = htmlMap.get(right) || "";
    const titleOf = html => (html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/\s+/g, " ").trim().toLowerCase();
    const h1Of = html => (html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!leftHtml || !rightHtml) FAILURES.push("Related service-page pair is missing: " + left + " / " + right);
    else if (titleOf(leftHtml).toLowerCase() === titleOf(rightHtml).toLowerCase() || h1Of(leftHtml).toLowerCase() === h1Of(rightHtml).toLowerCase()) {
      FAILURES.push("Related service pages need distinct titles and primary headings: " + left + " / " + right);
    }
  }

  const quickServiceSection = homePage.match(/<section\b[^>]*id=["']quick-service-finder["'][\s\S]*?<\/section>/i)?.[0] || "";
  const quickServices = [
    ["accounting", "Accounting.html", "Accounting.html"],
    ["gst", "GST Services.html", "GST Services.html"],
    ["income-tax", "Income Tax Services.html", "Income Tax Services.html"],
    ["audit", "Auditing.html", "Auditing.html"],
    ["company", "Company Services.html", "Company Services.html"],
    ["payroll", "Salary Slip &amp; Payroll Services.html", "Salary Slip & Payroll Services.html"],
    ["finance", "loan-assistance.html", "loan-assistance.html"],
    ["startup", "Business Startup.html", "Business Startup.html"]
  ];
  if (!quickServiceSection) FAILURES.push("Homepage is missing the quick service finder.");
  if ((quickServiceSection.match(/class=["']quick-service-card["']/g) || []).length !== 8) {
    FAILURES.push("Homepage quick service finder should contain eight category shortcuts.");
  }
  for (const [key, href, target] of quickServices) {
    if (!quickServiceSection.includes('data-quick-service="' + key + '"')) {
      FAILURES.push("Homepage quick service shortcut is missing: " + key);
    }
    if (!quickServiceSection.includes('href="' + href + '"')) {
      FAILURES.push("Homepage quick service shortcut has an unexpected target for: " + key);
    }
    if (!allSet.has(target)) {
      FAILURES.push("Homepage quick service target does not exist: " + target);
    }
  }
  if (!homePage.includes("What do you need help with?") || !homePage.includes("Browse all services")) {
    FAILURES.push("Homepage quick service finder heading or full-directory link is missing.");
  }
  const indexedQuickTargets = [
    "quick-accounting-bookkeeping", "quick-gst-services", "quick-income-tax-tds",
    "quick-audit-assurance", "quick-company-llp", "quick-payroll-labour",
    "quick-loan-finance", "quick-startup-business"
  ];
  for (const id of indexedQuickTargets) {
    if (!read("heading-search-index.js").includes("index.html#" + id)) {
      FAILURES.push("Homepage quick service shortcut is missing from website heading search: " + id);
    }
  }

  const seoPageData = [
    ["Accounting.html", "https://easeconsultancy.in/Accounting.html", "Accounting & Bookkeeping"],
    ["GST Services.html", "https://easeconsultancy.in/GST%20Services.html", "GST Services"],
    ["Income Tax Services.html", "https://easeconsultancy.in/Income%20Tax%20Services.html", "Income Tax & TDS"],
    ["Auditing.html", "https://easeconsultancy.in/Auditing.html", "Audit & Assurance"],
    ["Company Services.html", "https://easeconsultancy.in/Company%20Services.html", "Company & LLP Services"],
    ["Salary Slip & Payroll Services.html", "https://easeconsultancy.in/Salary%20Slip%20%26%20Payroll%20Services.html", "Payroll & Labour Compliance"],
    ["loan-assistance.html", "https://easeconsultancy.in/loan-assistance.html", "Loan Assistance"],
    ["Business Startup.html", "https://easeconsultancy.in/Business%20Startup.html", "Startup & Business Advisory"]
  ];
  const parseJsonLd = (html, file) => {
    const parsed = [];
    for (const match of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try { parsed.push(JSON.parse(match[1])); }
      catch { FAILURES.push(file + " contains invalid JSON-LD."); }
    }
    return parsed.flatMap(node => Array.isArray(node["@graph"]) ? node["@graph"] : [node]);
  };
  const homepageNodes = parseJsonLd(homePage, "index.html");
  if (!homepageNodes.some(node => node["@type"] === "Organization" && node.name === "Ease Consultancy")) FAILURES.push("Homepage Organization structured data is missing.");
  if (!homepageNodes.some(node => node["@type"] === "WebSite" && node.name === "Ease Consultancy")) FAILURES.push("Homepage WebSite structured data is missing.");
  const seenSeoTitles = [];
  const sitemapXml = read("sitemap.xml");
  for (const [file, canonicalUrl, breadcrumbName] of seoPageData) {
    const html = htmlMap.get(file) || "";
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const description = attr(meta(html, "name", "description"), "content");
    const canonicalTag = tags(html, "link").find(tag => attr(tag, "rel").toLowerCase() === "canonical") || "";
    const canonical = attr(canonicalTag, "href");
    if (!title.trim()) FAILURES.push(file + " is missing a search title.");
    if (title && seenSeoTitles.includes(title)) FAILURES.push(file + " has a duplicate search title.");
    if (title) seenSeoTitles.push(title);
    if (description.length < 70 || description.length > 170) FAILURES.push(file + " meta description should be a concise page-specific summary (70–170 characters).");
    if (canonical !== canonicalUrl) FAILURES.push(file + " canonical URL does not match its intended URL.");
    const nodes = parseJsonLd(html, file);
    const breadcrumb = nodes.find(node => node["@type"] === "BreadcrumbList");
    const service = nodes.find(node => node["@type"] === "Service");
    if (!breadcrumb || !Array.isArray(breadcrumb.itemListElement) || breadcrumb.itemListElement.length !== 3) FAILURES.push(file + " is missing its three-level BreadcrumbList structured data.");
    else if (breadcrumb.itemListElement[2]?.name !== breadcrumbName) FAILURES.push(file + " breadcrumb name does not match its service category.");
    if (!service || service.url !== canonicalUrl || service.provider?.["@id"] !== "https://easeconsultancy.in/#business") FAILURES.push(file + " Service structured data is missing or does not reference the site LocalBusiness entity.");
    const sitemapEntryStart = sitemapXml.indexOf("<loc>" + canonicalUrl + "</loc>");
    const sitemapEntryHasDate = sitemapEntryStart >= 0 && /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(sitemapXml.slice(sitemapEntryStart, sitemapEntryStart + 180));
    if (!sitemapEntryHasDate) FAILURES.push(file + " sitemap entry is missing its last-modified date.");
  }
  const companyDirectoryPage = htmlMap.get("Company Services.html") || "";
  const companyCompliancePage = htmlMap.get("company-llp-services.html") || "";
  const gstCompliancePage = htmlMap.get("gst-services.html") || "";
  const payrollAutomationPage = htmlMap.get("payroll-payslip-processing.html") || "";
  if (!companyDirectoryPage.includes("Company &amp; LLP Services Directory") ||
      !companyDirectoryPage.includes("service directory") ||
      !companyCompliancePage.includes("Company &amp; LLP Compliance Support") ||
      !companyCompliancePage.includes("existing companies and LLPs") ||
      !companyCompliancePage.includes("Company%20Services.html")) {
    FAILURES.push("Company & LLP overview and ongoing-compliance pages must have distinct search intent and cross-navigation.");
  }
  if (!gstCompliancePage.includes("GST Audit, Annual Return &amp; E-Compliance") ||
      !gstCompliancePage.includes("GST registration and periodic return filing have a dedicated service page") ||
      !gstCompliancePage.includes("GST%20Services.html")) {
    FAILURES.push("GST audit/annual-compliance hub must be distinct from the registration and return-filing landing page.");
  }
  if (!payrollAutomationPage.includes("Payslip Automation &amp; Payroll Systems") ||
      !payrollAutomationPage.includes("payroll-processing.html") ||
      !payrollAutomationPage.includes("full monthly payroll computation")) {
    FAILURES.push("Payslip automation page must be distinct from full monthly payroll processing.");
  }
  const searchTitleMap = read("heading-search-index.js");
  for (const [file, title] of [
    ["Company Services.html", "Company & LLP Services Directory"],
    ["company-llp-services.html", "Company & LLP Compliance Support"],
    ["gst-services.html", "GST Audit, Annual Return & E-Compliance"],
    ["payroll-payslip-processing.html", "Payslip Automation & Payroll Systems"]
  ]) {
    if (!searchTitleMap.includes('"' + file + '":"' + title)) {
      FAILURES.push(file + " search title index is stale after service-scope differentiation.");
    }
  }
    const homepageSitemapStart = sitemapXml.indexOf("<loc>https://easeconsultancy.in/</loc>");
  const homepageSitemapHasDate = homepageSitemapStart >= 0 && /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(sitemapXml.slice(homepageSitemapStart, homepageSitemapStart + 180));
  if (!homepageSitemapHasDate) FAILURES.push("Homepage sitemap last-modified date is missing.");
  const relatedTargets = [
    "cloud-accounting.html","cash-flow-forecasting.html","gst-registration-return-filing.html","gst-audit-annual-return.html","e-invoice-e-way-bill.html",
    "income-tax-return-filing-itr.html","advance-tax-planning.html","tds-returns-filing.html","income-tax-representation.html",
    "statutory-audit.html","tax-audit-44ab.html","internal-audit.html","stock-audit.html","process-audit.html","due-diligence.html",
    "company-llp-registration.html","mca-filings-director-kyc.html","closure-strike-off.html","payroll-processing.html","monthly-salary-slip.html",
    "salary-structuring.html","pf-esi-registration.html","form-16-generation.html","cma-report-for-loans.html","loan-proposal-docs.html",
    "working-capital-monitoring.html","credit-rating-support.html","business-model-setup.html","project-reports.html","investor-pitch-deck.html",
    "dpiit-registration.html","funding-support.html","feasibility-study.html"
  ];
  const serviceGuideSource = read("ease-enquiry-context.js");
  for (const target of relatedTargets) {
    if (!allSet.has(target)) FAILURES.push("Related-service internal link target does not exist: " + target);
    if (!serviceGuideSource.includes('"' + target + '"')) FAILURES.push("Service guide does not include related link: " + target);
  }
  if (!serviceGuideSource.includes('aria-label", "Breadcrumb"') || !serviceGuideSource.includes('aria-label", "Related services"')) {
    FAILURES.push("Visible service breadcrumbs or related-service navigation is missing.");
  }

  const serviceGuidePages = [
    "Accounting.html", "GST Services.html", "Income Tax Services.html", "Auditing.html",
    "Company Services.html", "Salary Slip & Payroll Services.html", "loan-assistance.html",
    "Business Startup.html"
  ];
  const guideScript = read("ease-enquiry-context.js");
  if (!read("heading-search-index.js").includes("seo-service-guide-20261214-v2")) {
    FAILURES.push("Shared heading index does not cache-bust the service guide helper.");
  }
  if (!guideScript.includes("__EASE_ENQUIRY_CONTEXT_INITIALIZED__") ||
      !guideScript.includes("service-enquiry-guide") || !guideScript.includes("Useful information and records")) {
    FAILURES.push("Shared service-enquiry guide renderer is missing.");
  }
  for (const file of serviceGuidePages) {
    if (!allSet.has(file)) FAILURES.push("A service-guide page is missing: " + file);
    const html = htmlMap.get(file) || "";
    if (!html.includes("heading-search-index.js") &&
        !/src=["']ease-enquiry-context\.js(?:\?[^"']*)?["']/.test(html)) {
      FAILURES.push(file + " does not load the service enquiry and checklist helper.");
    }
  }
  if (!/href="loan-assistance\.html"/.test(quickServiceSection)) {
    FAILURES.push("Homepage Loan & Finance shortcut should open the Loan Assistance service page.");
  }

  const contactPage = htmlMap.get("contact.html") || ""
  if (!/id=["']serviceInterest["']/.test(contactPage)) FAILURES.push("Contact form is missing the optional service selector.");
  if (!/name=["']phone["'][^>]*type=["']tel["']/.test(contactPage)) FAILURES.push("Contact form is missing the optional phone field.");
  if (!/name=["']source_page["']/.test(contactPage)) FAILURES.push("Contact form is missing source-page attribution.");
  const contactContextScript = contactPage.indexOf("ease-enquiry-context.js");
  const contactFormHandler = contactPage.indexOf("ease-form-handler.js");
  if (contactContextScript < 0) FAILURES.push("Contact page is missing the contextual enquiry prefill script.");
  if (contactContextScript >= 0 && contactFormHandler >= 0 && contactContextScript > contactFormHandler) {
    FAILURES.push("Contact enquiry context must initialize before the shared form handler.");
  }
  if (!/href=["']tel:\+919935479764["']/.test(contactPage)) FAILURES.push("Contact page phone link does not match the published business number.");
  if (/href=["']tel:\+919876543210["']/.test(contactPage)) FAILURES.push("Contact page contains a stale phone link.");
  if (!/wa\.me\/919935479764/.test(contactPage)) FAILURES.push("Contact page is missing its direct WhatsApp contact action.");
  if (!read("heading-search-index.js").includes("ease-enquiry-context.js")) FAILURES.push("Shared heading index does not load the enquiry-context helper.");

  const bookingPage = htmlMap.get("consultation-availability.html") || "";
  const thankYouPage = htmlMap.get("thank-you.html") || "";
  if (!/name=["']source_page["']/.test(bookingPage)) FAILURES.push("Consultation form is missing source-page attribution.");
  if (!/name=["']preferred_date["'][^>]*type=["']date["']/.test(bookingPage)) FAILURES.push("Consultation form is missing its preferred date input.");
  if (!/preferred time window \(IST\)/i.test(bookingPage)) FAILURES.push("Consultation form does not label its time window as IST.");
  if (!/not a confirmed booking/i.test(bookingPage)) FAILURES.push("Consultation page must clearly state that requests are not confirmed bookings.");
  if (!/Asia\/Kolkata/.test(read("ease-form-handler.js"))) FAILURES.push("Shared form handler does not validate booking dates using IST.");
  if (!/request-context/.test(thankYouPage) || !/params\.get\("service"\)/.test(thankYouPage)) FAILURES.push("Thank-you page is missing safe service-context confirmation.");
  if (!/not a confirmed appointment/i.test(thankYouPage)) FAILURES.push("Thank-you page must state that consultation requests are not confirmed appointments.");
  if (!/consultation-availability/.test(read("ease-enquiry-context.js"))) FAILURES.push("Service-context helper does not preserve consultation links.");

  for (const id of ["contactForm", "careerForm", "bookingForm"]) {
    const found = forms.some(({ html }) => html.includes('id="' + id + '"') || html.includes("id='" + id + "'"));
    if (!found) FAILURES.push("Expected enquiry form is missing: " + id);
  }

  const aiFiles = ["ease-ai-config.js", "ease-ai-knowledge.js", "ease-ai-assistant.js"];
  for (const file of aiFiles) if (!allSet.has(file)) FAILURES.push("AI assistant dependency is missing: " + file);
  if (allSet.has("ease-ai-assistant.js") && !/availabilityNote|website-only|published on the Ease Consultancy website/i.test(read("ease-ai-assistant.js"))) {
    FAILURES.push("AI assistant website-knowledge fallback was not detected.");
  }

  for (const calculatorFile of ["finance.html", "Finance and Loan.html.html"]) {
    const calculatorHtml = htmlMap.get(calculatorFile) || "";
    if (!calculatorHtml.includes('id="calculator-three-theme-20261211"')) FAILURES.push(calculatorFile + " is missing the calculator three-theme visual system.");
    if (!/href=["'][./]*ease-theme-system\.css\?build=[^"']+["']/i.test(calculatorHtml)) FAILURES.push(calculatorFile + " is missing the versioned shared theme token stylesheet.");
    if (!calculatorHtml.includes('id="ease-final-theme-controller"')) FAILURES.push(calculatorFile + " is missing the three-theme controller.");
    for (const selector of [".panel", ".sidebar", ".card", ".result", ".btn", "table th", ".schedule"]) {
      if (!calculatorHtml.includes(selector)) FAILURES.push(calculatorFile + " is missing expected calculator surface selector: " + selector);
    }
    if (calculatorHtml.includes('id="ai-fab"') || calculatorHtml.includes('id="ai-panel"') || calculatorHtml.includes("Finance AI Assistant")) {
      FAILURES.push(calculatorFile + " still contains the duplicate legacy Finance AI launcher or panel.");
    }
    if (!/src=["']ease-ai-assistant\.js(?:\?[^"']*)?["']/.test(calculatorHtml)) {
      FAILURES.push(calculatorFile + " is missing the shared Ease AI Assistant used across the website.");
    }
  }

  // Reuse sharedThemeCss already loaded for the public-email suppression checks.

  if (!sharedThemeCss.includes("flex-wrap: wrap !important") ||
      !sharedThemeCss.includes(".navbar .nav-inner > .nav-links.open") ||
      !sharedThemeCss.includes(".navbar .nav-links .ease-nav-search input")) {
    FAILURES.push("Shared mobile navigation must wrap its open menu and keep the heading-search input reachable.");
  }

  if (!sharedThemeCss.includes(".ease-site-loader .globe") ||
      !sharedThemeCss.includes("@media (prefers-reduced-motion: reduce)")) {
    FAILURES.push("Shared theme CSS is missing the responsive globe loader or reduced-motion handling.");
  }
  const loaderSource = read("ease-nav-search.js");
  if (!loaderSource.includes("__EASE_GLOBE_LOADER_INITIALIZED__") ||
      !loaderSource.includes('role", "status') ||
      !loaderSource.includes("Loading Ease Consultancy") ||
      !loaderSource.includes("7000")) {
    FAILURES.push("Shared navigation script is missing the accessible globe loader or its failsafe timeout.");
  }

  const searchHelper = read("ease-nav-search.js");
  if (!searchHelper.includes("ease-submit-documents-link") ||
      !searchHelper.includes("Submit Documents") ||
      !searchHelper.includes("/#ease-document-intake") ||
      !searchHelper.includes("max-width: 1100px") ||
      !searchHelper.includes(".navbar #menuBtn, .navbar .menu-btn")) {
    FAILURES.push("Shared navigation is missing the site-wide Submit Documents action.");
  }
  const intakeSource = read("ease-document-intake.js");
  if (!intakeSource.includes('new URLSearchParams(window.location.search).get("source_page")') ||
      !intakeSource.includes('window.location.hash === "#ease-document-intake"')) {
    FAILURES.push("Document intake is missing source-page attribution or post-load anchor scrolling.");
  }
  const driveStorageSource = read("ease-ai-worker/drive-storage.js");
  if (!driveStorageSource.includes("TRACKING_HEADERS") ||
      !driveStorageSource.includes("sheets.googleapis.com/v4") ||
      !driveStorageSource.includes("customer-tracking-sheet-id") ||
      !driveStorageSource.includes("appendCustomerTrackingRow(accessToken")) {
    FAILURES.push("Private Google Sheets customer-register integration is missing.");
  }
  if (!(htmlMap.get("privacy-policy.html") || "").includes("private Google Spreadsheet")) {
    FAILURES.push("Privacy Policy does not disclose private spreadsheet-based customer submission tracking.");
  }

  if (!searchHelper.includes("ArrowDown") || !searchHelper.includes("aria-activedescendant") || !searchHelper.includes("findMatches")) {
    FAILURES.push("Shared heading search is missing keyboard navigation or safe query matching.");
  }
  const searchPages = htmlPages.filter(file => (htmlMap.get(file) || "").includes('id="easeNavSearchInput"'));
  if (!searchPages.length) FAILURES.push("No pages expose the shared navigation search input.");
  for (const file of searchPages) {
    const html = htmlMap.get(file) || "";
    const headingIndexBuild = html.match(/heading-search-index\.js\?build=([^"'\s]+)/)?.[1];
    const navigationSearchBuild = html.match(/ease-nav-search\.js\?build=([^"'\s]+)/)?.[1];
    if (!headingIndexBuild) {
      FAILURES.push(file + " does not use a versioned heading search index.");
    }
    if (!navigationSearchBuild) {
      FAILURES.push(file + " does not load the versioned shared navigation search controller.");
    }
    const cacheVersionMap = read("scripts/bump-asset-cache.mjs");
    const expectedHeadingIndexBuild = cacheVersionMap.match(/"heading-search-index\.js"\s*:\s*"([^"]+)"/)?.[1];
    const expectedNavigationSearchBuild = cacheVersionMap.match(/"ease-nav-search\.js"\s*:\s*"([^"]+)"/)?.[1];
    if (headingIndexBuild && expectedHeadingIndexBuild && headingIndexBuild !== expectedHeadingIndexBuild) {
      FAILURES.push(file + " heading-index cache version does not match the shared asset version map.");
    }
    const acceptedNavigationSearchBuilds = new Set([
      expectedNavigationSearchBuild,
      "nav-search-20261226-tablet-menu-v4"
    ].filter(Boolean));
    if (navigationSearchBuild && expectedNavigationSearchBuild &&
        !acceptedNavigationSearchBuilds.has(navigationSearchBuild)) {
      FAILURES.push(file + " navigation-controller cache version does not match the shared asset version map.");
    }
    if (html.includes('id="ease-global-nav-search"')) {
      FAILURES.push(file + " still contains the duplicated inline navigation search controller.");
    }
  }
  if (htmlMap.get("index.html")?.includes('id="ease-universal-heading-search"')) {
    FAILURES.push("Homepage still contains a separate legacy heading-search controller.");
  }

  const themeCss = read("ease-theme-system.css");
  if (!themeCss.includes("html body .navbar #modeToggle") ||
      !themeCss.includes("max-width: 60px !important") ||
      !themeCss.includes("max-height: 32px !important")) {
    FAILURES.push("Shared theme stylesheet must override legacy ID-based theme-toggle dimensions.");
  }
  const sharedThemeEntry = read("ease-ai-assistant.css");
  if (!/^@import url\("\.\/ease-theme-system\.css\?build=[^"]+"\);/.test(sharedThemeEntry)) {
    FAILURES.push("Shared theme stylesheet is not loaded through the versioned global CSS entry.");
  }
  for (const token of [
    "--theme-page", "--theme-surface", "--theme-ink", "--theme-muted",
    "--theme-heading", "--theme-link", "--theme-primary-bg", "--theme-primary-fg",
    "--theme-control-border", "--theme-focus"
  ]) {
    if (!themeCss.includes(token)) FAILURES.push("Global theme stylesheet is missing token: " + token);
  }
  if (!/html body\.dark:not\(\.theme-midnight\):not\(\.midnight\)\s*\{/.test(themeCss)) FAILURES.push("Graphite dark theme tokens are missing.");
  if (!/html body\.theme-midnight[\s\S]*?html body\.midnight/.test(themeCss)) FAILURES.push("Forest midnight theme tokens are missing.");
  if (/html body\.theme-midnight:not\(\.dark\):not\(\.midnight\)/.test(themeCss) || !/html body\.theme-midnight:not\(\.dark\)/.test(themeCss)) FAILURES.push("Midnight theme selectors must support both midnight classes applied together.");
  if (!themeCss.includes("Final WCAG contrast corrections")) FAILURES.push("Final theme contrast corrections are missing.");
  if (!themeCss.includes('section[aria-labelledby="ease-faq-title"]')) FAILURES.push("Shared theme stylesheet is missing FAQ section contrast rules.");
  if (!themeCss.includes("Specific page-local overrides that were found by the WCAG contrast scan.")) FAILURES.push("Shared theme stylesheet is missing the final targeted contrast overrides.");
  if (!/\.topbar[\s\S]*?--theme-topbar-bg/.test(themeCss)) FAILURES.push("Theme-aware topbar contrast rules are missing.");
  if (!/button\[type="submit"\][\s\S]*?--theme-primary-fg/.test(themeCss)) FAILURES.push("Theme-aware submit button foreground rules are missing.");
  for (const file of htmlPages.filter(name => !["404.html", "thank-you.html"].includes(name))) {
    if (!htmlMap.get(file)?.includes("ease-ai-assistant.css")) {
      FAILURES.push(file + " is not connected to the shared theme stylesheet.");
    }
  }
  for (const file of [
    "Auditing.html", "Company Services.html", "Business Startup.html",
    "Other Tax Services.html", "Representation Litigation.html",
    "working-capital-monitoring.html"
  ]) {
    const html = htmlMap.get(file) || "";
    if (!html.includes('id="modeToggle"') || !html.includes('id="ease-final-theme-controller"')) {
      FAILURES.push(file + " does not support the shared three-theme controller.");
    }
  }


  // The shared design layer owns borderless navigation search and site-wide spacing.
  const layoutCss = read("ease-theme-system.css");
  for (const requiredRule of [
    "html body .navbar .ease-nav-search:focus-within",
    ".ease-nav-search input:focus-visible",
    "focus-within > i",
    "html body main .section",
    ".related-services-grid",
    "padding-inline: clamp(16px, 3vw, 30px)",
    "row-gap: clamp(14px, 1.8vw, 22px)"
  ]) {
    if (!layoutCss.includes(requiredRule)) FAILURES.push("Shared layout stylesheet is missing rule: " + requiredRule);
  }
  const layoutAuditScript = read("scripts/layout-audit.mjs");
  const requiredViewportWidths = [320, 375, 430, 768, 1024, 1366, 1920];
  if (!layoutAuditScript.includes("sitemap.xml") ||
      requiredViewportWidths.some(width => !layoutAuditScript.includes("width: " + width)) ||
      !layoutAuditScript.includes("easeNavSearchInput") ||
      !layoutAuditScript.includes("accessibilityWarnings")) {
    FAILURES.push("Full-page responsive layout audit is missing sitemap coverage, one or more required viewport widths, or mobile/desktop search checks.");
  }

  const updatesPage = htmlMap.get("updates.html") || "";
  const updateCards = [...updatesPage.matchAll(/<article[^>]*class=["\']update-row["\'][^>]*>[\s\S]*?<\/article>/gi)];
  const clientImpactCards = (updatesPage.match(/class=["\']update-impact["\']/gi) || []).length;
  if (updateCards.length < 13 || clientImpactCards !== updateCards.length) {
    FAILURES.push("Every official business update card must include a scoped client-impact note.");
  }
  if (!/Last checked:\s*30 Dec 2026/i.test(updatesPage)) {
    FAILURES.push("Business Updates page must retain a dated last-checked label for live-smoke verification.");
  }

  console.log("Ease Consultancy static QA");
  console.log("HTML pages:", htmlPages.length);
  console.log("Indexable pages:", indexablePages.length);
  console.log("Sitemap entries:", locations.length);
  console.log("Formspree forms:", forms.length);
  console.log("Local files:", allFiles.length);
  if (WARNINGS.length) {
    console.log("\nWarnings (" + WARNINGS.length + "):");
    for (const warning of WARNINGS) console.log(" - " + warning);
  }
  if (FAILURES.length) {
    console.error("\nFailures (" + FAILURES.length + "):");
    for (const failure of FAILURES) console.error(" - " + failure);
    process.exitCode = 1;
  } else {
    console.log("\nAll static website checks passed.");
  }
}

main();
