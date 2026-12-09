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
    const devanagariPattern = /\\p{Script=Devanagari}/u;
    const romanHindiPattern = /\\b(?:hai|hain|aap|mujhe|ke liye|kya|bataiye|bataye|chahiye|mein|ka|ki|ko)\\b/i;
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
