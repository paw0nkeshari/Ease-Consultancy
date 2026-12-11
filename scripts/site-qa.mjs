import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const FAILURES = [];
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
  const indexablePages = htmlPages.filter(file => !["404.html", "thank-you.html"].includes(file));
  const indexedFiles = new Set(indexablePages);
  const idMap = new Map();
  const htmlMap = new Map();

  if (!allSet.has("index.html")) FAILURES.push("Root index.html is missing.");
  if (!allSet.has("sitemap.xml")) FAILURES.push("sitemap.xml is missing.");
  if (!allSet.has("robots.txt")) FAILURES.push("robots.txt is missing.");
  if (!allSet.has("404.html")) FAILURES.push("Custom 404.html is missing.");
  if (!allSet.has("thank-you.html")) FAILURES.push("Form thank-you fallback page is missing.");
  if (!allSet.has("ease-form-handler.js")) FAILURES.push("Shared form handler is missing.");
  if (!allSet.has("ease-enquiry-context.js")) FAILURES.push("Shared enquiry-context helper is missing.");

  for (const file of htmlPages) {
    const html = read(file);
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

  for (const file of indexablePages) {
    const html = htmlMap.get(file);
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

  for (const file of ["404.html", "thank-you.html"]) {
    if (!htmlMap.has(file)) continue;
    if (!/noindex,\s*nofollow/i.test(attr(meta(htmlMap.get(file), "name", "robots"), "content"))) {
      FAILURES.push(file + " should be noindex, nofollow.");
    }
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
  if (!/Sitemap:\s*https:\/\/easeconsultancy\.in\/sitemap\.xml/i.test(robots)) {
    FAILURES.push("robots.txt does not declare the canonical sitemap URL.");
  }

  for (const required of [
    "README.md", "SECURITY.md", "ease-ai-knowledge.json",
    "ease-ai-question-library.csv", "AI-SETUP-GUIDE.md",
    "SITE-MAINTENANCE-NOTES.md", "VALIDATION-REPORT.txt", "scripts"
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

  const serviceGuidePages = [
    "Accounting.html", "GST Services.html", "Income Tax Services.html", "Auditing.html",
    "Company Services.html", "Salary Slip & Payroll Services.html", "loan-assistance.html",
    "Business Startup.html"
  ];
  const guideScript = read("ease-enquiry-context.js");
  if (!read("heading-search-index.js").includes("service-guides-20261211")) {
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
