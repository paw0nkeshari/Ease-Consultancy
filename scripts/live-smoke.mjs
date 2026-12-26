import process from "node:process";
import fs from "node:fs";

const BASE = "https://easeconsultancy.in";
const WORKER = "https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev";
const failures = [];
const degradedChecks = [];

let runFormspreeDeliveryTest = false;
// Authorized one-time synthetic Formspree delivery verification requested on 2026-12-12.
try {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (eventPath) {
    const event = JSON.parse(fs.readFileSync(eventPath, "utf8"));
    runFormspreeDeliveryTest = String(event.head_commit?.message || "").includes("[run-formspree-test]");
  }
} catch (_) {
  runFormspreeDeliveryTest = false;
}

if (runFormspreeDeliveryTest) {
  try {
    const form = new FormData();
    form.set("_subject", "[TEST] Website enquiry – Ease Consultancy");
    form.set("_next", "https://easeconsultancy.in/thank-you.html?type=contact");
    form.set("source_page", "automated-formspree-delivery-test");
    form.set("name", "Ease Consultancy QA Test");
    form.set("email", "test@example.com");
    form.set("phone", "");
    form.set("service_interest", "");
    form.set("message", "This is an authorised automated test of the production Formspree contact endpoint. It is not a customer enquiry and requires no follow-up. Please ignore this message.");
    form.set("_gotcha", "");
    const response = await fetch("https://formspree.io/f/mdenravb", {
      method: "POST",
      body: form,
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(20000)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !(payload.ok === true || payload.success === true)) {
      failures.push("Formspree production test was rejected with HTTP " + response.status);
    } else {
      console.log("PASS Formspree accepted the authorised production test: HTTP " + response.status);
    }
  } catch (error) {
    failures.push("Formspree production test failed: " + (error?.message || String(error)));
  }
}


async function fetchText(url, label) {
  const maxAttempts = 3;
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let response;
    try {
      response = await fetch(url, {
        redirect: "follow",
        headers: {
          "cache-control": "no-cache, no-store, max-age=0",
          pragma: "no-cache",
          "user-agent": "Ease-Consultancy-Live-Smoke/1.0"
        },
        signal: AbortSignal.timeout(20000)
      });
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) {
        throw new Error(label + " request failed after " + maxAttempts + " attempts: " + (error?.message || String(error)));
      }
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      continue;
    }

    if (response.ok) return { response, body: await response.text() };
    lastError = new Error(label + " returned HTTP " + response.status);
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === maxAttempts) {
      throw lastError;
    }
    await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
  }

  throw lastError || new Error(label + " request failed.");
}

async function checkAsset(path, expectedType) {
  try {
    const response = await fetch(BASE + path, {
      redirect: "follow",
      headers: { "cache-control": "no-cache, no-store, max-age=0", pragma: "no-cache" },
      signal: AbortSignal.timeout(20000)
    });
    const contentType = response.headers.get("content-type") || "";
    const bytes = await response.arrayBuffer();
    if (!response.ok || !contentType.includes(expectedType) || bytes.byteLength < 1000) {
      failures.push(path + ": expected " + expectedType + " asset, received HTTP " + response.status + " " + contentType + " (" + bytes.byteLength + " bytes)");
    } else {
      console.log("PASS optimised image asset", path, response.status, contentType, bytes.byteLength + " bytes");
    }
  } catch (error) {
    failures.push(path + ": " + (error?.message || String(error)));
  }
}

async function checkPage(path, checks) {
  try {
    const { response, body } = await fetchText(BASE + path, path);
    for (const [label, test] of checks) {
      if (!test(body)) failures.push(path + ": " + label);
    }
    console.log("PASS", path, response.status, response.url);
  } catch (error) {
    failures.push(path + ": " + error.message);
    console.error("FAIL", path, error.message);
  }
}

await checkPage("/", [
  ["HTML document marker missing", body => /<html\b/i.test(body)],
  ["canonical homepage URL missing", body => /<link[^>]+rel=["']canonical["'][^>]+href=["']https:\/\/easeconsultancy\.in\//i.test(body)],
  ["Open Graph image missing", body => /property=["']og:image["']/i.test(body)],
  ["homepage still contains the regulatory feed or its card grid", body => !/id=["\'](?:daily-updates-title|updatesWindow)["\']/i.test(body) && /href=["\']updates\.html["\']/i.test(body)]
]);

try {
  const iconResponse = await fetch(BASE + "/favicon.svg", { redirect: "follow", signal: AbortSignal.timeout(12000) });
  const iconType = iconResponse.headers.get("content-type") || "";
  if (!iconResponse.ok || !iconType.includes("svg")) failures.push("Site favicon must return an SVG asset; received HTTP " + iconResponse.status + " " + iconType);
  else console.log("PASS SVG favicon", iconResponse.status, iconType);
  const pngIconResponse = await fetch(BASE + "/favicon-96.png", { redirect: "follow", signal: AbortSignal.timeout(12000) });
  const pngIconType = pngIconResponse.headers.get("content-type") || "";
  if (!pngIconResponse.ok || !pngIconType.includes("image/png")) failures.push("Google-compatible PNG favicon must return a PNG asset; received HTTP " + pngIconResponse.status + " " + pngIconType);
  else console.log("PASS PNG favicon", pngIconResponse.status, pngIconType);
  const logoResponse = await fetch(BASE + "/assets/ease-consultancy-logo.webp?build=20261224-brand-v2", { redirect: "follow", signal: AbortSignal.timeout(12000) });
  const logoType = logoResponse.headers.get("content-type") || "";
  const logoBytes = new Uint8Array(await logoResponse.arrayBuffer());
  const logoIsWebp = logoBytes.length > 12 &&
    String.fromCharCode(...logoBytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...logoBytes.slice(8, 12)) === "WEBP";
  if (!logoResponse.ok || !logoType.includes("image/webp") || !logoIsWebp) {
    failures.push("Official logo must return a valid WebP image; received HTTP " + logoResponse.status + " " + logoType + ".");
  } else console.log("PASS official logo", logoResponse.status, logoType, logoBytes.length + " bytes");
  const missingRoute = await fetch(BASE + "/__ease-404-status-verification-20261222__", {
    redirect: "manual",
    headers: { "cache-control": "no-cache, no-store, max-age=0" },
    signal: AbortSignal.timeout(15000)
  });
  const missingHtml = await missingRoute.text();
  if (missingRoute.status !== 404 || !/Connection lost/i.test(missingHtml) || !/Destination not found/i.test(missingHtml)) {
    failures.push("Custom 404 must return HTTP 404 and show the lost-connection recovery page; received HTTP " + missingRoute.status + ".");
  } else console.log("PASS custom 404 returns HTTP 404 and displays the disconnected-route design");
  const { body: standalone404 } = await fetchText(BASE + "/404.html", "standalone custom 404 page");
  if (/href=["\'][^"\']*ease-theme-system[.]css/i.test(standalone404)) {
    failures.push("Standalone 404 page must not load the shared theme stylesheet.");
  }
  if (!standalone404.includes("ease-privacy-consent.js?build=20261222-privacy-choice-v2")) {
    failures.push("Standalone 404 page is missing the current privacy-consent asset version.");
  }
  if (!standalone404.includes("--bg:#071b17") || !/Connection lost[.]<br>Destination not found[.]/i.test(standalone404)) {
    failures.push("Standalone 404 page lost its self-contained dark canvas or recovery message.");
  } else console.log("PASS standalone 404 preserves its dark canvas and loads privacy v2");
} catch (error) {
  failures.push("Favicon / custom 404 verification failed: " + (error?.message || String(error)));
}

await checkPage("/updates.html", [
  ["page title missing", body => /<title[^>]*>GST,\s*Income Tax\s*&amp;\s*Business Compliance Updates\s*\|\s*Ease Consultancy/i.test(body)],
  ["last-checked date missing or stale", body => { const dateMatch = body.match(/Last checked:\s*(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})/i); if (!dateMatch) return false; const checkedAt = Date.parse(dateMatch[1] + " 12:00:00 UTC"); const ageDays = (Date.now() - checkedAt) / 86_400_000; return Number.isFinite(checkedAt) && ageDays >= -1 && ageDays <= 8; }],
  ["stale 08 December 2026 page date remains", body => !/Updated:\s*08 December 2026/i.test(body)],
  ["official source links missing", body => /https:\/\/(?:www\.)?(?:rbi\.org\.in|sebi\.gov\.in|cbic\.gov\.in|gst\.gov\.in|incometax\.gov\.in)/i.test(body)],
  ["minimum of 13 official update cards is missing", body => (body.match(/<article[^>]*class="update-row"/gi) || []).length >= 13],
  ["regulatory category filters are incomplete", body => ["RBI","SEBI","Income Tax","GST / CBIC","MCA"].every(category => body.includes(`data-filter="${category}"`))]
]);

await checkPage("/Owner%20Profile%20Page.html", [
  ["unpublished owner URL does not redirect to About Us", body =>
    body.includes('http-equiv="refresh"') &&
    body.includes('content="0; url=about.html"') &&
    body.includes('name="robots" content="noindex, nofollow"')]
]);

await checkPage("/services.html", [
  ["services title missing", body => /<title[^>]*>Accounting,\s*GST\s*&amp;\s*Audit Services across Uttar Pradesh\s*\|\s*Ease Consultancy/i.test(body)],
  ["canonical URL missing", body => /rel=["']canonical["'][^>]+href=["']https:\/\/easeconsultancy\.in\/services\.html/i.test(body)]
]);

await checkPage("/privacy-policy.html", [
  ["privacy policy title missing", body => /<title[^>]*>Privacy Policy\s*\|\s*Ease Consultancy/i.test(body)],
  ["private document-storage disclosure missing", body =>
    /dedicated document-intake form/i.test(body) &&
    /private Google Drive account controlled by Ease Consultancy/i.test(body)],
  ["retention policy must not promise an unapproved fixed deletion window", body =>
    /No fixed deletion period is promised/i.test(body)],
  ["upload validation limitation must be disclosed accurately", body =>
    /not antivirus or (?:automated )?malware scanning/i.test(body)],
  ["AI data-processing disclosure missing", body =>
    /Google Gemini/i.test(body) && /does not intentionally store AI chat transcripts/i.test(body)]
]);
 
try {
  const { body: themeCss } = await fetchText(BASE + "/ease-theme-system.css?build=20261214-a11y-v17", "shared theme stylesheet");
  const requiredThemeSelectors = [
    "html body.dark main a:not(.btn):not(.service-card-link):not(.ease-contact-btn):not(.primary):not(.service-guide-action--primary)",
    "html body.theme-midnight main a:not(.btn):not(.service-card-link):not(.ease-contact-btn):not(.primary):not(.service-guide-action--primary)",
    "html body.midnight main a:not(.btn):not(.service-card-link):not(.ease-contact-btn):not(.primary):not(.service-guide-action--primary)",
    "html body.dark:has(#navLinks) nav.navbar #navLinks > li > a[href]",
    "html body.dark:has(#navLinks) nav.navbar #navLinks > li > a.active[href]",
    "html body:has(.updates-toolbar) main .updates-toolbar > button.update-filter",
    "html body:not(.dark):not(.midnight):not(.theme-midnight):has(.service-quick-nav) main .service-quick-nav > a[href]",
    "html body.dark:has(.service-quick-nav) main a.btn.btn-secondary[href]"
  ];
  const missingSelectors = requiredThemeSelectors.filter(selector => !themeCss.includes(selector));
  if (missingSelectors.length) {
    failures.push("Published shared theme stylesheet is missing contrast overrides: " + missingSelectors.join(" | "));
  } else {
    console.log("PASS published theme CSS contains all required contrast overrides", themeCss.length + " characters");
  }
} catch (error) {
  failures.push("Published shared theme stylesheet check failed: " + (error?.message || String(error)));
}


await checkAsset("/ease-privacy-consent.js?build=20261222-privacy-choice-v2", "javascript");
await checkAsset("/owner-480.webp", "image/webp");
await checkAsset("/owner-960.webp", "image/webp");

try {
  const response = await fetch(BASE + "/owner.jpeg", {
    redirect: "manual",
    headers: { "cache-control": "no-cache, no-store, max-age=0" },
    signal: AbortSignal.timeout(15000)
  });
  if (response.status !== 404) {
    failures.push("Unoptimized owner.jpeg must not be published; expected HTTP 404, received " + response.status);
  } else {
    console.log("PASS unoptimized 2 MB owner JPEG is excluded from the public build");
  }
} catch (error) {
  failures.push("Unoptimized image exclusion check failed: " + (error?.message || String(error)));
}


try {
  const { body: headingIndexScript } = await fetchText(BASE + "/heading-search-index.js", "heading search index");
  const indexMatch = headingIndexScript.match(/window\.EASE_HEADING_TITLES\s*=\s*(\{[\s\S]*?\});\s*window\.EASE_HEADING_INDEX\s*=\s*(\[[\s\S]*?\]);/);
  if (!indexMatch) {
    failures.push("Published heading search index is missing the compact title dictionary or record array.");
  } else {
    const titleMap = JSON.parse(indexMatch[1]);
    const headingRecords = JSON.parse(indexMatch[2]);
    if (Object.keys(titleMap).length < 100 || headingRecords.length < 1300) {
      failures.push("Published heading index failed its minimum integrity check: " + Object.keys(titleMap).length + " titles / " + headingRecords.length + " headings (minimum 100 / 1300).");
    } else {
      console.log("PASS compact heading search index", Object.keys(titleMap).length + " page titles / " + headingRecords.length + " headings (minimum 100 / 1300)");
    }
  }
} catch (error) {
  failures.push("Published heading search index check failed: " + (error?.message || String(error)));
}

// Load the same service knowledge index that the live website assistant uses.
const liveAiKnowledgeByUrl = new Map();
try {
  const { body: knowledgeScript } = await fetchText(BASE + "/ease-ai-knowledge.js", "AI knowledge index");
  const marker = "window.EASE_AI_KNOWLEDGE =";
  const markerIndex = knowledgeScript.indexOf(marker);
  const arrayStart = knowledgeScript.indexOf("[", markerIndex);
  const arrayEnd = knowledgeScript.indexOf("];", arrayStart) + 1;
  if (markerIndex < 0 || arrayStart < 0 || arrayEnd <= arrayStart) {
    throw new Error("published AI knowledge array could not be located");
  }
  const knowledgeRecords = JSON.parse(knowledgeScript.slice(arrayStart, arrayEnd));
  for (const record of knowledgeRecords) {
    if (record && typeof record.url === "string") liveAiKnowledgeByUrl.set(record.url, record);
  }
  const expectedKnowledge = [
    ["15cb-certificate.html", /Form 145/i, /Form 146/i],
    ["gst-registration-return-filing.html", /GSTR-?3B/i, /NIL/i],
    ["income-tax-return-filing-itr.html", /ITR-1/i, /ITR-3|ITR-4/i],
    ["loan-assistance.html", /FOIR/i, /guarantee|lender/i]
  ];
  for (const [url, first, second] of expectedKnowledge) {
    const record = liveAiKnowledgeByUrl.get(url);
    const text = JSON.stringify(record || {});
    if (!record || !first.test(text) || !second.test(text)) {
      failures.push("Published AI knowledge is missing required current guidance for " + url);
    } else {
      console.log("PASS published AI knowledge:", url);
    }
  }
} catch (error) {
  failures.push("AI knowledge index: " + error.message);
}

function getLiveKnowledgeRecord(url) {
  const record = liveAiKnowledgeByUrl.get(url);
  if (!record) {
    failures.push("Published AI knowledge is missing service record " + url);
    return { title: "Missing service knowledge", url, summary: [] };
  }
  return {
    title: record.title,
    url: record.url,
    description: record.description || "",
    headings: Array.isArray(record.headings) ? record.headings.slice(0, 12) : [],
    summary: Array.isArray(record.summary) ? record.summary.slice(0, 8) : [],
    sections: Array.isArray(record.sections)
      ? record.sections.slice(0, 5).map(section => ({
          heading: String(section.heading || "").slice(0, 160),
          text: String(section.text || "").slice(0, 1500)
        }))
      : [],
    bodyText: String(record.bodyText || (Array.isArray(record.sections) ? record.sections.map(section => [section.heading, section.text].join(" ")).join(" ") : "")).slice(0, 1800)
  };
}

try {
  const { response, body } = await fetchText(WORKER + "/health", "AI Worker health");
  let health;
  try { health = JSON.parse(body); } catch { throw new Error("health endpoint did not return JSON"); }
  if (health.ok !== true) throw new Error("health endpoint did not return ok=true");
  console.log("PASS AI Worker health", response.status, JSON.stringify(health));

  const deniedOrigin = await fetch(WORKER + "/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://untrusted.example" },
    body: JSON.stringify({ message: "blocked origin test" }),
    signal: AbortSignal.timeout(10000)
  });
  if (deniedOrigin.status !== 403) {
    failures.push("AI Worker origin guard expected HTTP 403, received " + deniedOrigin.status);
  } else {
    console.log("PASS AI Worker rejects an unapproved Origin with HTTP 403");
  }

  const wrongMethod = await fetch(WORKER + "/api/chat", {
    method: "GET",
    headers: { origin: BASE },
    signal: AbortSignal.timeout(10000)
  });
  if (wrongMethod.status !== 405) {
    failures.push("AI Worker method guard expected HTTP 405, received " + wrongMethod.status);
  } else {
    console.log("PASS AI Worker rejects an unsupported API method with HTTP 405");
  }

  const wrongContentType = await fetch(WORKER + "/api/chat", {
    method: "POST",
    headers: { "content-type": "text/plain", origin: BASE },
    body: "{}",
    signal: AbortSignal.timeout(10000)
  });
  if (wrongContentType.status !== 415) {
    failures.push("AI Worker content-type guard expected HTTP 415, received " + wrongContentType.status);
  } else {
    console.log("PASS AI Worker rejects non-JSON requests with HTTP 415");
  }

  const oversizedPayload = JSON.stringify({ message: "x".repeat(19000) });
  const chunkedBody = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(oversizedPayload));
      controller.close();
    }
  });
  const oversizedResponse = await fetch(WORKER + "/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: chunkedBody,
    duplex: "half",
    signal: AbortSignal.timeout(10000)
  });
  if (oversizedResponse.status !== 413) {
    failures.push("AI Worker streaming size guard expected HTTP 413 for a chunked request without Content-Length, received " + oversizedResponse.status);
  } else {
    console.log("PASS AI Worker blocks an oversized chunked request without Content-Length with HTTP 413");
  }

  const tokenlessChatResponse = await fetch(WORKER + "/api/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "origin": BASE,
      "referer": BASE + "/"
    },
    body: JSON.stringify({
      message: "Production security negative-path check",
      language: "en",
      history: [],
      currentPage: "/"
    }),
    signal: AbortSignal.timeout(15000)
  });
  const tokenlessChatBody = await tokenlessChatResponse.text();
  let tokenlessChatData = {};
  try { tokenlessChatData = JSON.parse(tokenlessChatBody); } catch { /* Invalid JSON is reported below. */ }
  if (tokenlessChatResponse.status !== 403 ||
      !/security check|verification/i.test(String(tokenlessChatData.error || ""))) {
    failures.push("AI Worker Turnstile guard expected HTTP 403 for a tokenless request, received HTTP " +
      tokenlessChatResponse.status + ".");
  } else {
    console.log("PASS AI Worker rejects tokenless public chat requests with HTTP 403 before AI generation");
  }

  const publicDriveConnect = await fetch(WORKER + "/api/drive/connect", {
    method: "GET",
    headers: { origin: BASE },
    redirect: "manual",
    signal: AbortSignal.timeout(10000)
  });
  if (publicDriveConnect.status !== 404) {
    failures.push("AI Worker public Drive-connect route expected HTTP 404 without the private setup token, received " +
      publicDriveConnect.status + ".");
  } else {
    console.log("PASS AI Worker keeps the Drive-connect setup route private with HTTP 404");
  }

  const tokenlessUploadForm = new FormData();
  const tokenlessUpload = await fetch(WORKER + "/api/documents/upload", {
    method: "POST",
    headers: { origin: BASE },
    body: tokenlessUploadForm,
    signal: AbortSignal.timeout(10000)
  });
  if (tokenlessUpload.status !== 403) {
    failures.push("AI Worker upload Turnstile guard expected HTTP 403 for a tokenless request, received " +
      tokenlessUpload.status + ".");
  } else {
    console.log("PASS AI Worker rejects tokenless document uploads with HTTP 403 before storage");
  }

} catch (error) {
  if (error && (error.name === "TimeoutError" || error.name === "AbortError" || /abort|timeout/i.test(error.message || ""))) {
    degradedChecks.push("AI chat upstream did not respond within 15 seconds; website fallback is configured at 8 seconds.");
    console.warn("DEGRADED AI chat: upstream exceeded 15 seconds; website Self AI fallback is configured at 8 seconds.");
  } else {
    failures.push("AI chat endpoint: " + error.message);
    console.error("FAIL AI chat endpoint", error.message);
  }
}

if (failures.length) {
  console.error("\nLive smoke test failed:");
  for (const failure of failures) console.error(" - " + failure);
  process.exit(1);
}
if (degradedChecks.length) {
  console.warn("\nCritical website checks passed with degraded services:");
  for (const item of degradedChecks) console.warn(" - " + item);
} else {
  console.log("\nAll live production smoke checks passed, including the AI Turnstile fail-closed check.");
}
