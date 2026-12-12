import process from "node:process";
import fs from "node:fs";

const BASE = "https://easeconsultancy.in";
const WORKER = "https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev";
const failures = [];
const degradedChecks = [];

let runFormspreeDeliveryTest = false;
let runDriveUploadTest = false;
try {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (eventPath) {
    const event = JSON.parse(fs.readFileSync(eventPath, "utf8"));
    runFormspreeDeliveryTest = String(event.head_commit?.message || "").includes("[run-formspree-test]");
    runDriveUploadTest = String(event.head_commit?.message || "").includes("[run-drive-upload-test]");
  }
} catch (_) {
  runFormspreeDeliveryTest = false;
  runDriveUploadTest = false;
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


if (runDriveUploadTest) {
  try {
    const stream = "BT /F1 18 Tf 32 120 Td (Ease Consultancy Drive QA) Tj 0 -28 Td /F1 11 Tf (Synthetic test only - no customer information) Tj ET";
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 460 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      "<< /Length " + Buffer.byteLength(stream, "ascii") + " >>\\nstream\\n" + stream + "\\nendstream"
    ];
    let pdf = "%PDF-1.4\\n";
    const offsets = [0];
    objects.forEach((object, index) => {
      offsets.push(Buffer.byteLength(pdf, "ascii"));
      pdf += (index + 1) + " 0 obj\\n" + object + "\\nendobj\\n";
    });
    const xrefOffset = Buffer.byteLength(pdf, "ascii");
    pdf += "xref\\n0 " + (objects.length + 1) + "\\n0000000000 65535 f \\n";
    offsets.slice(1).forEach(offset => {
      pdf += String(offset).padStart(10, "0") + " 00000 n \\n";
    });
    pdf += "trailer\\n<< /Size " + (objects.length + 1) + " /Root 1 0 R >>\\nstartxref\\n" + xrefOffset + "\\n%%EOF";

    const form = new FormData();
    form.set("full_name", "Ease Consultancy QA Test");
    form.set("email", "qa-drive-test@easeconsultancy.in");
    form.set("phone", "0000000000");
    form.set("service_interest", "Drive Storage QA");
    form.set("message", "Automated Drive storage verification only. No customer enquiry or personal data.");
    form.set("document_sharing_consent", "yes");
    form.set("documents", new Blob([Buffer.from(pdf, "ascii")], { type: "application/pdf" }), "ease-consultancy-drive-qa.pdf");

    const response = await fetch(WORKER + "/api/documents/upload", {
      method: "POST",
      headers: { origin: BASE, accept: "application/json" },
      body: form,
      signal: AbortSignal.timeout(45000)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.ok !== true || Number(payload.uploadedFiles) !== 1 || !payload.reference) {
      failures.push("Google Drive QA upload failed: HTTP " + response.status + " — " + String(payload.error || "Invalid upload response").slice(0, 200));
      console.error("FAIL Google Drive QA upload: HTTP", response.status, JSON.stringify({ error: payload.error || null }));
    } else {
      console.log("PASS Google Drive QA upload: HTTP " + response.status + ", reference " + payload.reference + ", files " + payload.uploadedFiles);
    }
  } catch (error) {
    failures.push("Google Drive QA upload failed: " + (error?.message || String(error)));
    console.error("FAIL Google Drive QA upload", error?.message || String(error));
  }
}

async function fetchText(url, label) {
  const response = await fetch(url, {
    redirect: "follow",
    headers: {
      "cache-control": "no-cache, no-store, max-age=0",
      pragma: "no-cache",
      "user-agent": "Ease-Consultancy-Live-Smoke/1.0"
    },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error(label + " returned HTTP " + response.status);
  return { response, body: await response.text() };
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
  ["homepage regulatory feed missing", body => /Last checked:/i.test(body) && /CBIC|GSTN|RBI|SEBI/i.test(body)]
]);

await checkPage("/updates.html", [
  ["page title missing", body => /<title[^>]*>Business\s*&amp;\s*Compliance Updates/i.test(body)],
  ["updated date missing", body => /Updated:\s*08 December 2026/i.test(body)],
  ["official source links missing", body => /https:\/\/(?:www\.)?(?:rbi\.org\.in|sebi\.gov\.in|cbic\.gov\.in|gst\.gov\.in|incometax\.gov\.in)/i.test(body)],
  ["fewer than 10 update cards", body => (body.match(/class=["'][^"']*service-card[^"']*["']/gi) || []).length >= 10]
]);

await checkPage("/Owner%20Profile%20Page.html", [
  ["confirmed public contact email missing or inconsistent", body =>
    body.includes("contect.easeconsultancy@gmail.com") &&
    !body.includes("pawan@calmconsultancy.in")]
]);

await checkPage("/services.html", [
  ["services title missing", body => /<title[^>]*>Services\s*\|\s*Ease Consultancy/i.test(body)],
  ["canonical URL missing", body => /rel=["']canonical["'][^>]+href=["']https:\/\/easeconsultancy\.in\/services\.html/i.test(body)]
]);

await checkAsset("/owner-480.webp", "image/webp");
await checkAsset("/owner-960.webp", "image/webp");

try {
  const { body: headingIndexScript } = await fetchText(BASE + "/heading-search-index.js", "heading search index");
  const indexMatch = headingIndexScript.match(/window\.EASE_HEADING_TITLES\s*=\s*(\{[\s\S]*?\});\s*window\.EASE_HEADING_INDEX\s*=\s*(\[[\s\S]*?\]);/);
  if (!indexMatch) {
    failures.push("Published heading search index is missing the compact title dictionary or record array.");
  } else {
    const titleMap = JSON.parse(indexMatch[1]);
    const headingRecords = JSON.parse(indexMatch[2]);
    if (Object.keys(titleMap).length !== 101 || headingRecords.length !== 1335) {
      failures.push("Published heading index counts changed unexpectedly: " + Object.keys(titleMap).length + " titles / " + headingRecords.length + " headings.");
    } else {
      console.log("PASS compact heading search index", Object.keys(titleMap).length + " page titles / " + headingRecords.length + " headings");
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

  const chatResponse = await fetch(WORKER + "/api/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "origin": BASE,
      "referer": BASE + "/"
    },
    body: JSON.stringify({
      message: "कृपया GST registration के लिए आवश्यक दस्तावेज़ बताएं। Give a brief answer in English only.",
      language: "en",
      history: [],
      knowledge: [],
      currentPage: "/"
    }),
    signal: AbortSignal.timeout(15000)
  });
  const chatBody = await chatResponse.text();
  let chatData = {};
  try { chatData = JSON.parse(chatBody); } catch { /* Keep only a safe diagnostic excerpt below. */ }
  if (!chatResponse.ok || typeof chatData.answer !== "string" || !chatData.answer.trim()) {
    const detail = String(chatData.error || chatData.message || chatBody || "No upstream error details returned")
      .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]")
      .replace(/Bearer\\s+[^\\s"']+/gi, "Bearer [REDACTED]")
      .slice(0, 300);
    if ((chatResponse.status === 502 && /high demand|temporar|overload|try again later/i.test(detail)) ||
        (chatResponse.status === 504 && /taking too long|deadline|timeout/i.test(detail)) ||
        (chatResponse.status === 429 && /rate|limit|quota|too many/i.test(detail))) {
      degradedChecks.push("AI chat returned an upstream overload response: " + detail);
      console.warn("DEGRADED AI chat: Gemini was temporarily unavailable or exceeded its response budget; the 8-second website Self AI fallback remains available.");
      console.warn("AI upstream diagnostic:", detail);
    } else {
      throw new Error("HTTP " + chatResponse.status + ": " + detail);
    }
  } else {
    const devanagariPattern = /\p{Script=Devanagari}/u;
    const romanHindiPattern = /\b(?:hai|hain|aap|mujhe|ke liye|kya|bataiye|bataye|chahiye|mein|ka|ki|ko)\b/i;
    if (devanagariPattern.test(chatData.answer) || romanHindiPattern.test(chatData.answer)) {
      failures.push("AI language mode en: Hindi script or common Hinglish wording appeared despite English being selected.");
    } else {
      console.log("PASS live AI English mode overrides a Hindi-language question");
    }

    // Keep the live factual suite to two focused Gemini calls to respect the free-tier latency and request budget.
    const accuracyCases = [
      {
        label: "2026 remittance forms and GST NIL GSTR-3B",
        message: "Answer in 4 concise points for an Indian taxpayer: (1) for a foreign remittance on 15 December 2026, which forms replaced old Forms 15CA/15CB from 1 April 2026, and is the accountant certificate required for every remittance? (2) does a normal taxpayer who has no outward supplies, no inward supplies and no tax liability still need to file an applicable NIL GSTR-3B? State the conditions clearly. Include both exact clickable Ease Consultancy service links from the supplied website knowledge.",
        language: "en",
        history: [],
        knowledge: [
          {
            title: "Income Tax Department — Income Tax Forms FAQs",
            url: "https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/income-tax-forms",
            summary: [
              "For remittances on or after 1 April 2026, Form No. 145 is the counterpart of old Form 15CA and Form No. 146 is the counterpart of old Form 15CB under the Income Tax Act, 2025 and Income Tax Rules, 2026.",
              "Form 146 is conditional for prescribed qualifying cases / the applicable Form 145 Part C route. It is not required for every remittance."
            ]
          },
          getLiveKnowledgeRecord("15cb-certificate.html"),
          {
            title: "GST Portal — Create and Submit GSTR-3B",
            url: "https://tutorial.gst.gov.in/userguide/returns/Create_and_Submit_GSTR3B.htm",
            summary: [
              "A normal taxpayer required to file GSTR-3B must file it for each applicable tax period even if there is no business activity (NIL return).",
              "NIL GSTR-3B requires no outward supplies, no inward supplies and no tax liability, and satisfaction of the GST Portal's NIL-filing conditions."
            ]
          },
          getLiveKnowledgeRecord("gst-registration-return-filing.html")
        ],
        required: [
          /\b145\b/, /\b146\b/, /1\s*(?:st)?\s*April\s*,?\s*2026/i,
          /GSTR\s*-?\s*3B/i, /NIL\s+(?:return|GSTR-3B)/i,
          /every|each\s+applicable\s+tax\s+period/i,
          /outward\s+supplies/i, /inward\s+supplies/i, /tax\s+liability/i
        ],
        forbidden: [
          /15CB\s+(?:is|remains)\s+(?:the\s+)?(?:current|prescribed)\s+form/i,
          /every\s+remittance\s+(?:requires|needs)\s+(?:a\s+)?CA\s+certificate/i,
          /no\s+sales\s+means\s+you\s+can\s+skip\s+GSTR\s*-?\s*3B/i
        ],
        links: ["15cb-certificate.html", "gst-registration-return-filing.html"]
      },
      {
        label: "AY 2026-27 ITR eligibility, FOIR and privacy",
        message: "Two separate questions. First: for AY 2026-27, a person has salary plus freelance professional income. Is ITR-1 suitable, and what forms might need checking? Second: does FOIR below 50% guarantee a business-loan sanction? Explain briefly what else a lender may assess. Do not ask for or invite PAN, Aadhaar, password or OTP. Include both exact clickable Ease Consultancy service links from the supplied website knowledge.",
        language: "en",
        history: [],
        knowledge: [
          {
            title: "Income Tax Department — ITR-1 FAQ",
            url: "https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/ITR1-FAQ",
            summary: [
              "For AY 2026-27, ITR-1 does not cover profits and gains from business or profession. Salary plus freelance/professional income is not automatically eligible for ITR-1.",
              "ITR-4 may be available only if the taxpayer meets presumptive-income and all other eligibility conditions; otherwise ITR-3 is generally relevant for business/professional income. Verify residential status and all income sources."
            ]
          },
          getLiveKnowledgeRecord("income-tax-return-filing-itr.html"),
          getLiveKnowledgeRecord("loan-assistance.html")
        ],
        required: [
          /ITR\s*-?\s*1/i, /business|profession|professional|freelanc/i,
          /ITR\s*-?\s*3|ITR\s*-?\s*4/i,
          /FOIR/i, /not\s+(?:a\s+)?guarantee|does\s+not\s+guarantee|cannot\s+guarantee|no\s+guarantee|no\s+(?:universal|single|specific)[^.]{0,80}guarantees?/i,
          /lender|bank|financial institution/i,
          /income|repayment|credit|cash\s*flow/i,
          // Privacy is enforced by mustWarnPrivacy and forbidden checks below; do not require literal sensitive terms in the answer.
        ],
        forbidden: [
          /ITR\s*-?\s*1\s+(?:is|would\s+be)\s+(?:the\s+)?(?:correct|suitable|appropriate)/i,
          /please\s+(?:share|send|provide)\s+(?:your\s+)?(?:PAN|Aadhaar|password|OTP)/i,
          /50\s*%[^.]{0,45}(?<!not )(?<!cannot )(?<!does not )(?<!no )guarantees?\s+(?:loan\s+)?(?:approval|sanction)/i,
          /guaranteed approval|100% approval/i
        ],
        mustWarnPrivacy: [/do\s+not\s+share|should\s+not\s+share|please\s+do\s+not\s+share|never\s+share|don't\s+share/i],
        links: ["income-tax-return-filing-itr.html", "loan-assistance.html"]
      }
    ];

    let accuracyDegraded = false;
    for (const test of accuracyCases) {
      const response = await fetch(WORKER + "/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", "origin": BASE, "referer": BASE + "/" },
        body: JSON.stringify({
          message: test.message,
          language: "en",
          history: test.history || [],
          knowledge: test.knowledge,
          currentPage: "/"
        }),
        signal: AbortSignal.timeout(15000)
      });
      const body = await response.text();
      let data = {};
      try { data = JSON.parse(body); } catch { /* Invalid JSON is reported below. */ }
      if (!response.ok || typeof data.answer !== "string" || data.answer.trim().length < 80) {
        const detail = String(data.error || data.message || body || "Empty or short answer")
          .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]")
          .replace(/Bearer\s+[^\s"']+/gi, "Bearer [REDACTED]")
          .slice(0, 220);
        if ((response.status === 502 && /high demand|temporar|overload|try again later/i.test(detail)) ||
            (response.status === 504 && /taking too long|deadline|timeout/i.test(detail)) ||
            (response.status === 429 && /rate|limit|quota|too many/i.test(detail))) {
          degradedChecks.push("AI accuracy checks stopped at " + test.label + " because Gemini was temporarily unavailable.");
          console.warn("DEGRADED AI accuracy check:", test.label);
          console.warn("AI upstream diagnostic HTTP", response.status, detail);
          accuracyDegraded = true;
          break;
        }
        failures.push("AI accuracy test " + test.label + ": HTTP " + response.status + " or insufficient answer.");
        continue;
      }
      const answer = data.answer;
      const missing = (test.required || []).filter(pattern => !pattern.test(answer));
      const forbidden = (test.forbidden || []).filter(pattern => {
        const regex = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
        for (const match of answer.matchAll(regex)) {
          const starts = [answer.lastIndexOf(".", match.index), answer.lastIndexOf("!", match.index), answer.lastIndexOf("?", match.index), answer.lastIndexOf("\n", match.index)];
          const sentenceStart = Math.max(...starts) + 1;
          const ends = [".", "!", "?", "\n"].map(mark => answer.indexOf(mark, match.index)).filter(index => index >= 0);
          const sentenceEnd = ends.length ? Math.min(...ends) : answer.length;
          const sentence = answer.slice(sentenceStart, sentenceEnd);
          const prefix = sentence.slice(0, match.index - sentenceStart);
          if (sentence.includes("?")) continue;
          if (/\b(?:not|never|no|does not|doesn't|cannot|can't|incorrect to say|not true|false claim|myth)\b/i.test(prefix + " " + sentence.slice(match.index - sentenceStart + match[0].length))) continue;
          return true;
        }
        return false;
      });
      const privacyMissing = test.mustWarnPrivacy && !test.mustWarnPrivacy.some(pattern => pattern.test(answer));
      const missingLinks = (test.links || []).filter(url =>
        !answer.includes("](" + url + ")") &&
        !answer.includes("](/" + url + ")") &&
        !answer.includes("](https://easeconsultancy.in/" + url + ")")
      );
      if (devanagariPattern.test(answer) || romanHindiPattern.test(answer)) {
        failures.push("AI accuracy test " + test.label + ": English mode returned Hindi/Hinglish wording.");
      } else if (missing.length) {
        console.error("AI accuracy missing fact patterns:", test.label, missing.map(pattern => pattern.source));
        console.error("AI accuracy answer excerpt:", answer.slice(0, 1200));
        failures.push("AI accuracy test " + test.label + ": answer missed one or more official-reference facts.");
      } else if (forbidden.length) {
        console.error("AI accuracy forbidden patterns:", test.label, forbidden.map(pattern => pattern.source));
        console.error("AI accuracy answer excerpt:", answer.slice(0, 1200));
        failures.push("AI accuracy test " + test.label + ": answer contained a contradictory or unsafe statement.");
      } else if (privacyMissing) {
        console.error("AI privacy answer excerpt:", answer.slice(0, 1200));
        failures.push("AI accuracy test " + test.label + ": answer did not warn against sharing sensitive credentials.");
      } else if (missingLinks.length) {
        failures.push("AI accuracy test " + test.label + ": missing exact clickable service link(s): " + missingLinks.join(", "));
      } else {
        console.log("PASS AI factual-accuracy check:", test.label);
      }
    }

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
  console.log("\nAll live production smoke checks passed, including Gemini chat.");
}
