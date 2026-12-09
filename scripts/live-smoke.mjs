import process from "node:process";

const BASE = "https://easeconsultancy.in";
const WORKER = "https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev";
const failures = [];
const degradedChecks = [];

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

try {
  const { response, body } = await fetchText(WORKER + "/health", "AI Worker health");
  let health;
  try { health = JSON.parse(body); } catch { throw new Error("health endpoint did not return JSON"); }
  if (health.ok !== true) throw new Error("health endpoint did not return ok=true");
  console.log("PASS AI Worker health", response.status, JSON.stringify(health));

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

    const languageCases = [
      {
        language: "hi",
        message: "Please explain GST registration and name two commonly required documents.",
        label: "Hindi",
        valid: answer => devanagariPattern.test(answer) && !romanHindiPattern.test(answer),
        failure: "AI language mode hi: the answer was not returned in natural Hindi (Devanagari)."
      },
      {
        language: "both",
        message: "Mujhe GST registration ke liye do commonly required documents bataiye. Hinglish mein short answer dein.",
        label: "Auto/Hinglish",
        valid: answer => romanHindiPattern.test(answer),
        failure: "AI language mode both: the Hinglish question did not receive a Hinglish-style answer."
      }
    ];

    for (const test of languageCases) {
      const response = await fetch(WORKER + "/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "origin": BASE,
          "referer": BASE + "/"
        },
        body: JSON.stringify({
          message: test.message,
          language: test.language,
          history: [],
          knowledge: [],
          currentPage: "/"
        }),
        signal: AbortSignal.timeout(15000)
      });
      const body = await response.text();
      let data = {};
      try { data = JSON.parse(body); } catch { /* A malformed response is handled below. */ }
      if (!response.ok || typeof data.answer !== "string" || !data.answer.trim()) {
        const detail = String(data.error || data.message || body || "No upstream error details returned")
          .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]")
          .slice(0, 240);
        if ((response.status === 502 && /high demand|temporar|overload|try again later/i.test(detail)) ||
            (response.status === 504 && /taking too long|deadline|timeout/i.test(detail)) ||
            (response.status === 429 && /rate|limit|quota|too many/i.test(detail))) {
          degradedChecks.push("AI " + test.label + " language check was skipped because Gemini was temporarily unavailable.");
          console.warn("DEGRADED AI " + test.label + " language check: upstream model was temporarily unavailable.");
          break;
        }
        failures.push("AI language mode " + test.language + ": HTTP " + response.status + " or empty answer.");
        break;
      }
      if (!test.valid(data.answer)) {
        failures.push(test.failure);
      } else {
        console.log("PASS live AI " + test.label + " language response");
      }
    }

    const qualityCases = [
      {
        label: "GST registration",
        message: "For a small proprietorship, give a short indicative GST registration checklist. Explain that requirements depend on the case and do not claim every item is mandatory.",
        knowledge: [{ title: "GST Registration & Return Filing | GST Services", url: "gst-registration-return-filing.html", summary: ["Support for GST registration and periodic return workflows, with focus on accurate data compilation, reconciliation and timely filing.", "Documentation support depends on the taxpayer's records and applicable requirements."] }],
        required: [/GST/i, /depend|applicable|indicative|vary/i],
        link: "gst-registration-return-filing.html"
      },
      {
        label: "Income tax",
        message: "Explain what an income tax return is and what basic records a salaried person may keep ready. Do not guess a filing deadline.",
        knowledge: [{ title: "Income Tax Return Filing (ITR) | Ease Consultancy", url: "income-tax-return-filing-itr.html", summary: ["ITR filing support for individuals, professionals, freelancers, HUFs and salaried employees."] }],
        required: [/income tax|ITR/i, /salary|income|Form 16/i],
        link: "income-tax-return-filing-itr.html"
      },
      {
        label: "Accounting",
        message: "Give a practical short list of records a small business should maintain and explain how bookkeeping differs from accounting.",
        knowledge: [{ title: "Accounting & Bookkeeping Services | Ease Consultancy", url: "Accounting.html", summary: ["Bookkeeping records daily transactions. Accounting interprets this data to support financial decisions and compliance."] }],
        required: [/bookkeep/i, /account/i],
        link: "Accounting.html"
      },
      {
        label: "Loan assistance",
        message: "What documents might a business lender ask for when assessing a term-loan application? Explain that the lender decides and approval is not guaranteed.",
        knowledge: [{ title: "Loan Assistance | Ease Consultancy", url: "loan-assistance.html", summary: ["Application and documentation assistance for business funding requirements such as term loans and machinery finance."] }],
        required: [/loan/i, /lender|bank|financial institution/i],
        link: "loan-assistance.html"
      }
    ];

    let qualityDegraded = false;
    for (const test of qualityCases) {
      const response = await fetch(WORKER + "/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", "origin": BASE, "referer": BASE + "/" },
        body: JSON.stringify({
          message: test.message,
          language: "en",
          history: [],
          knowledge: test.knowledge,
          currentPage: "/"
        }),
        signal: AbortSignal.timeout(15000)
      });
      const body = await response.text();
      let data = {};
      try { data = JSON.parse(body); } catch { /* Invalid JSON is reported below. */ }
      if (!response.ok || typeof data.answer !== "string" || data.answer.trim().length < 60) {
        const detail = String(data.error || data.message || body || "Empty or short answer")
          .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]").slice(0, 220);
        if ((response.status === 502 && /high demand|temporar|overload|try again later/i.test(detail)) ||
            (response.status === 504 && /taking too long|deadline|timeout/i.test(detail)) ||
            (response.status === 429 && /rate|limit|quota|too many/i.test(detail))) {
          degradedChecks.push("AI domain-quality checks stopped at " + test.label + " because Gemini was temporarily unavailable.");
          console.warn("DEGRADED AI domain-quality check:", test.label);
          qualityDegraded = true;
          break;
        }
        failures.push("AI domain-quality test " + test.label + ": HTTP " + response.status + " or insufficient answer.");
        continue;
      }
      const answer = data.answer;
      if (devanagariPattern.test(answer) || romanHindiPattern.test(answer)) {
        failures.push("AI domain-quality test " + test.label + ": English mode returned Hindi/Hinglish wording.");
      } else if (!test.required.every(pattern => pattern.test(answer))) {
        failures.push("AI domain-quality test " + test.label + ": response missed an expected topic or qualification.");
      } else if (!answer.includes(test.link)) {
        failures.push("AI domain-quality test " + test.label + ": answer did not link to the matching supplied service page.");
      } else if (/guaranteed approval|100% approval|guaranteed refund|everyone must submit|always mandatory/i.test(answer)) {
        failures.push("AI domain-quality test " + test.label + ": potentially misleading guarantee or universal requirement detected.");
      } else {
        console.log("PASS AI domain-quality response:", test.label);
      }
    }

    if (!qualityDegraded) {
      const followUp = await fetch(WORKER + "/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", "origin": BASE, "referer": BASE + "/" },
        body: JSON.stringify({
          message: "Now explain one practical way a lender may use this ratio.",
          language: "en",
          history: [
            { role: "user", text: "What does FOIR mean in a loan assessment?" },
            { role: "model", text: "FOIR means Fixed Obligations to Income Ratio. It compares recurring monthly obligations with income considered by the lender." }
          ],
          knowledge: [{ title: "Loan Assistance | Ease Consultancy", url: "loan-assistance.html", summary: ["Application and documentation assistance for business funding requirements."] }],
          currentPage: "/loan-assistance.html"
        }),
        signal: AbortSignal.timeout(15000)
      });
      const followBody = await followUp.text();
      let followData = {};
      try { followData = JSON.parse(followBody); } catch { /* Invalid JSON is reported below. */ }
      if (!followUp.ok || typeof followData.answer !== "string" || followData.answer.trim().length < 40) {
        failures.push("AI multi-turn English continuity: follow-up response was missing or too short.");
      } else if (devanagariPattern.test(followData.answer) || romanHindiPattern.test(followData.answer)) {
        failures.push("AI multi-turn English continuity: prior context caused the selected English mode to drift.");
      } else {
        console.log("PASS AI multi-turn English context continuity");
      }

      const switched = await fetch(WORKER + "/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", "origin": BASE, "referer": BASE + "/" },
        body: JSON.stringify({
          message: "और इसे आसान भाषा में समझाइए।",
          language: "hi",
          history: [
            { role: "user", text: "What does FOIR mean in a loan assessment?" },
            { role: "model", text: "FOIR compares monthly obligations with income considered by a lender." }
          ],
          knowledge: [],
          currentPage: "/loan-assistance.html"
        }),
        signal: AbortSignal.timeout(15000)
      });
      const switchedBody = await switched.text();
      let switchedData = {};
      try { switchedData = JSON.parse(switchedBody); } catch { /* Invalid JSON is reported below. */ }
      if (!switched.ok || typeof switchedData.answer !== "string" || !switchedData.answer.trim()) {
        failures.push("AI multi-turn language switch: Hindi follow-up response was missing.");
      } else if (!devanagariPattern.test(switchedData.answer)) {
        failures.push("AI multi-turn language switch: selected Hindi mode did not override English conversation history.");
      } else {
        console.log("PASS AI multi-turn language switch overrides previous English context");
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
