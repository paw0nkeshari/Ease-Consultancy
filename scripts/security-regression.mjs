import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { handleDriveDocumentUpload } from "../ease-ai-worker/drive-storage.js";
import worker from "../ease-ai-worker/index.js";

const workerSource = await readFile(new URL("../ease-ai-worker/index.js", import.meta.url), "utf8");
const driveSource = await readFile(new URL("../ease-ai-worker/drive-storage.js", import.meta.url), "utf8");
const securityTxt = await readFile(new URL("../.well-known/security.txt", import.meta.url), "utf8");
const jekyllConfig = await readFile(new URL("../_config.yml", import.meta.url), "utf8");
const assistantSource = await readFile(new URL("../ease-ai-assistant.js", import.meta.url), "utf8");
const publicConfig = await readFile(new URL("../ease-ai-config.js", import.meta.url), "utf8");
const formHandlerSource = await readFile(new URL("../ease-form-handler.js", import.meta.url), "utf8");

test("AI JSON endpoint retains its strict streaming request cap", () => {
  assert.match(workerSource, /const limit = 18_000/);
  assert.match(workerSource, /request\.body\.getReader\(\)/);
  assert.ok(workerSource.includes("Content-Type must be application/json."));
});

test("document intake enforces a stream cap before multipart parsing", () => {
  assert.match(driveSource, /function limitedBodyResponse\(request, maxBytes\)/);
  assert.match(driveSource, /const boundedBody = limitedBodyResponse\(request, MAX_TOTAL_BYTES \+ 256_000\)/);
  assert.match(driveSource, /form = await boundedBody\.formData\(\)/);
  assert.match(driveSource, /MAX_FILES = 8/);
  assert.match(driveSource, /MAX_FILE_BYTES = 8 \* 1024 \* 1024/);
  assert.match(driveSource, /MAX_TOTAL_BYTES = 20 \* 1024 \* 1024/);
});

test("public security.txt contains required, current disclosure fields", () => {
  assert.match(securityTxt, /^Canonical: https:\/\/easeconsultancy\.in\/.well-known\/security\.txt$/m);
  assert.match(securityTxt, /^Contact: https:\/\/easeconsultancy\.in\/contact\.html$/m);
  const expiry = securityTxt.match(/^Expires: (.+)$/m)?.[1];
  assert.ok(expiry, "Expires field must exist");
  assert.ok(Number.isFinite(Date.parse(expiry)), "Expires must be a valid date");
  assert.ok(Date.parse(expiry) > Date.now(), "security.txt must not already be expired");
  assert.ok(Date.parse(expiry) - Date.now() < 366 * 24 * 60 * 60 * 1000, "Expires should stay within one year");
  assert.match(securityTxt, /^Preferred-Languages: en, hi$/m);
  assert.match(jekyllConfig, /^include:\n  - \.htaccess\n  - \.well-known$/m);
});

test("chunked multipart upload without Content-Length is stopped at the stream boundary", async () => {
  const chunk = new Uint8Array(6 * 1024 * 1024);
  let emitted = 0;
  const body = new ReadableStream({
    pull(controller) {
      if (emitted >= 4) {
        controller.close();
        return;
      }
      emitted += 1;
      controller.enqueue(chunk);
    }
  });
  const request = new Request("https://worker.test/api/documents/upload", {
    method: "POST",
    headers: { "Content-Type": "multipart/form-data; boundary=security-test-boundary" },
    body,
    duplex: "half"
  });
  assert.equal(request.headers.get("Content-Length"), null);
  const env = {
    DRIVE_TOKEN_STORE: { get: async () => null },
    GOOGLE_OAUTH_CLIENT_ID: "test-client",
    GOOGLE_OAUTH_CLIENT_SECRET: "test-secret",
    DRIVE_TOKEN_ENCRYPTION_KEY: "test-key"
  };
  const response = await handleDriveDocumentUpload(request, env, {});
  assert.equal(response.status, 413);
  const payload = await response.json();
  assert.match(payload.error, /larger than the 20 MB total limit/i);
  assert.equal(emitted, 4, "the stream should stop as soon as the configured limit is crossed");
});

test("normal multipart submission still parses and reaches the existing Drive authorization guard", async () => {
  const form = new FormData();
  form.set("full_name", "Security Regression Test");
  form.set("email", "security-test@example.invalid");
  form.set("phone", "0000000000");
  form.set("service_interest", "Regression test");
  form.set("document_sharing_consent", "yes");
  const request = new Request("https://worker.test/api/documents/upload", {
    method: "POST",
    body: form
  });
  const env = {
    DRIVE_TOKEN_STORE: { get: async () => null },
    GOOGLE_OAUTH_CLIENT_ID: "test-client",
    GOOGLE_OAUTH_CLIENT_SECRET: "test-secret",
    DRIVE_TOKEN_ENCRYPTION_KEY: "test-key"
  };
  const response = await handleDriveDocumentUpload(request, env, {});
  assert.equal(response.status, 502);
  const payload = await response.json();
  assert.match(payload.error, /Google Drive has not been connected by the document-storage owner/i);
});


const SECURITY_HEADER_EXPECTATIONS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
};

function assertSecurityHeaders(response) {
  for (const [name, value] of Object.entries(SECURITY_HEADER_EXPECTATIONS)) {
    assert.equal(response.headers.get(name), value, `missing or incorrect ${name}`);
  }
}

test("Worker API responses and CORS preflight carry defensive response headers", async () => {
  const env = {
    ALLOWED_ORIGINS: "https://easeconsultancy.in,https://www.easeconsultancy.in",
    RATE_LIMITER: { limit: async () => ({ success: true }) }
  };
  const health = await worker.fetch(new Request("https://worker.test/health"), env);
  assert.equal(health.status, 200);
  assertSecurityHeaders(health);
  assert.equal(health.headers.get("Cache-Control"), "no-store");

  const preflight = await worker.fetch(new Request("https://worker.test/api/chat", {
    method: "OPTIONS",
    headers: {
      Origin: "https://easeconsultancy.in",
      "Access-Control-Request-Method": "POST"
    }
  }), env);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), "https://easeconsultancy.in");
  assertSecurityHeaders(preflight);
});

test("Worker strictly rejects unapproved origins and preserves method restrictions", async () => {
  const env = {
    ALLOWED_ORIGINS: "https://easeconsultancy.in",
    RATE_LIMITER: { limit: async () => ({ success: true }) }
  };
  const denied = await worker.fetch(new Request("https://worker.test/api/chat", {
    method: "POST",
    headers: { Origin: "https://attacker.example", "Content-Type": "application/json" },
    body: JSON.stringify({ message: "test" })
  }), env);
  assert.equal(denied.status, 403);
  assertSecurityHeaders(denied);
  assert.equal(denied.headers.get("Access-Control-Allow-Origin"), null);

  const methodDenied = await worker.fetch(new Request("https://worker.test/api/chat", {
    method: "GET",
    headers: { Origin: "https://easeconsultancy.in" }
  }), env);
  assert.equal(methodDenied.status, 405);
  assertSecurityHeaders(methodDenied);
});

test("Worker native rate-limit binding blocks requests before provider calls", async () => {
  let calls = 0;
  const env = {
    ALLOWED_ORIGINS: "https://easeconsultancy.in",
    RATE_LIMITER: { limit: async () => { calls += 1; return { success: false }; } }
  };
  const response = await worker.fetch(new Request("https://worker.test/api/chat", {
    method: "POST",
    headers: { Origin: "https://easeconsultancy.in", "Content-Type": "application/json" },
    body: JSON.stringify({ message: "security regression" })
  }), env);
  assert.equal(calls, 1);
  assert.equal(response.status, 429);
  assertSecurityHeaders(response);
  assert.match((await response.json()).error, /too many requests/i);
});

test("AI inference uses the Cloudflare binding only; Drive credentials remain server-side and browser renderer treats AI output as text", () => {
  assert.match(workerSource, /env\.AI\.run\(MODEL/);
  assert.doesNotMatch(workerSource, /GEMINI_API_KEY|generativelanguage\.googleapis\.com|callGemini/);
  assert.match(driveSource, /env\.GOOGLE_OAUTH_CLIENT_SECRET/);
  assert.match(driveSource, /crypto\.subtle\.encrypt/);
  assert.match(driveSource, /crypto\.subtle\.decrypt/);
  assert.match(driveSource, /AES-GCM/);

  const browserCode = publicConfig + "\n" + assistantSource + "\n" + formHandlerSource;
  assert.doesNotMatch(browserCode, /AIza[0-9A-Za-z_-]{30,}/);
  assert.doesNotMatch(browserCode, /(?:GEMINI_API_KEY|GOOGLE_OAUTH_CLIENT_SECRET|DRIVE_TOKEN_ENCRYPTION_KEY)\s*[:=]\s*["'`][^"'`]+/);

  const start = assistantSource.indexOf("const renderAssistantText");
  const end = assistantSource.indexOf("const say =", start);
  assert.ok(start >= 0 && end > start, "the safe assistant renderer must remain present");
  const renderer = assistantSource.slice(start, end);
  assert.match(renderer, /document\.createTextNode/);
  assert.match(renderer, /textContent/);
  assert.doesNotMatch(renderer, /innerHTML\s*=/);
});

test("document upload responses retain no-store and defensive headers when storage is unavailable", async () => {
  const response = await handleDriveDocumentUpload(
    new Request("https://worker.test/api/documents/upload", { method: "POST", body: new FormData() }),
    {},
    {}
  );
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assertSecurityHeaders(response);
});




test("Ease AI uses Cloudflare Workers AI as the primary answer model with RAG context", async () => {
  const originalFetch = globalThis.fetch;
  let modelName;
  let modelInput;
  let unexpectedFetches = 0;
  globalThis.fetch = async () => {
    unexpectedFetches += 1;
    throw new Error("Unexpected provider HTTP request; Gemini must not run by default.");
  };

  try {
    const env = {
      ALLOWED_ORIGINS: "https://easeconsultancy.in",
      GEMINI_API_KEY: "test-only-secret-must-not-be-used",
      RATE_LIMITER: { limit: async () => ({ success: true }) },
      AI_SEARCH: {
        get(instanceName) {
          assert.equal(instanceName, "ease-ai-public-v1");
          return {
            async search(args) {
              assert.equal(args.ai_search_options.retrieval.retrieval_type, "hybrid");
              return {
                chunks: [{
                  score: 0.92,
                  text: "# GST Registration & Return Filing\nSource URL: https://easeconsultancy.in/gst-registration-return-filing.html\n\n### GSTR-3B NIL return rules\nA normal taxpayer required to file GSTR-3B must file every applicable tax period. NIL filing requires no outward supplies, no inward supplies, no tax liability and GST Portal NIL conditions.",
                  item: { key: "page-053-gst-registration-return-filing.md", metadata: { category: "gst", visibility: "public" } }
                }]
              };
            }
          };
        }
      },
      AI: {
        async run(model, input) {
          modelName = model;
          modelInput = input;
          return {
            choices: [{
              message: {
                role: "assistant",
                content: "A normal taxpayer must file GSTR-3B for every applicable period. NIL filing is appropriate only when all NIL conditions are met."
              },
              finish_reason: "stop"
            }]
          };
        }
      }
    };

    const response = await worker.fetch(new Request("https://worker.test/api/chat", {
      method: "POST",
      headers: { Origin: "https://easeconsultancy.in", "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Explain NIL GSTR-3B when there are no sales",
        language: "en",
        history: [],
        knowledge: []
      })
    }), env);

    assert.equal(response.status, 200);
    assert.equal(modelName, "@cf/zai-org/glm-4.7-flash");
    assert.equal(modelInput.chat_template_kwargs.enable_thinking, false);
    assert.match(modelInput.messages[0].content, /GSTR-3B NIL return rules/);
    assert.match(modelInput.messages[0].content, /easeconsultancy\.in\/gst-registration-return-filing\.html/);
    const payload = await response.json();
    assert.equal(payload.provider, "cloudflare");
    assert.equal(payload.model, "@cf/zai-org/glm-4.7-flash");
    assert.equal(payload.knowledgeMode, "rag");
    assert.ok(payload.sources.some(source => source.url === "https://easeconsultancy.in/gst-registration-return-filing.html"));
    assert.equal(unexpectedFetches, 0, "Gemini must not be called on the default chat path");
    assertSecurityHeaders(response);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Ease AI preserves the existing local website-knowledge fallback when AI Search is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  let modelInput;
  globalThis.fetch = async () => {
    throw new Error("Unexpected Gemini/provider HTTP request.");
  };

  try {
    const env = {
      ALLOWED_ORIGINS: "https://easeconsultancy.in",
      GEMINI_API_KEY: "test-only-secret-must-not-be-used",
      RATE_LIMITER: { limit: async () => ({ success: true }) },
      AI_SEARCH: {
        get() { return { search: async () => { throw new Error("index temporarily unavailable"); } }; }
      },
      AI: {
        async run(model, input) {
          assert.equal(model, "@cf/zai-org/glm-4.7-flash");
          modelInput = input;
          return { choices: [{ message: { content: "Accounting support helps a business maintain accurate records." } }] };
        }
      }
    };
    const response = await worker.fetch(new Request("https://worker.test/api/chat", {
      method: "POST",
      headers: { Origin: "https://easeconsultancy.in", "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Explain accounting support",
        language: "en",
        history: [],
        knowledge: [{ title: "Accounting & Bookkeeping Services", url: "Accounting.html", description: "Accounting support for businesses." }]
      })
    }), env);

    assert.equal(response.status, 200);
    assert.match(modelInput.messages[0].content, /Accounting & Bookkeeping Services/);
    const payload = await response.json();
    assert.equal(payload.knowledgeMode, "local");
    assert.equal(payload.provider, "cloudflare");
    assert.ok(payload.sources.some(source => source.url === "Accounting.html"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Ease AI does not silently fall back to Gemini when the Cloudflare model is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  let outboundFetches = 0;
  globalThis.fetch = async () => {
    outboundFetches += 1;
    throw new Error("Gemini should remain opt-in.");
  };

  try {
    const env = {
      ALLOWED_ORIGINS: "https://easeconsultancy.in",
      GEMINI_API_KEY: "test-only-secret-must-not-be-used",
      RATE_LIMITER: { limit: async () => ({ success: true }) },
      AI: { run: async () => { throw new Error("Daily Workers AI neuron quota exceeded."); } }
    };
    const response = await worker.fetch(new Request("https://worker.test/api/chat", {
      method: "POST",
      headers: { Origin: "https://easeconsultancy.in", "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Explain GST NIL return", language: "en", history: [], knowledge: [] })
    }), env);

    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /free model capacity/i);
    assert.equal(outboundFetches, 0);
    assertSecurityHeaders(response);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("live regulatory search does not call any external model in the free configuration", async () => {
  const originalFetch = globalThis.fetch;
  let outboundFetches = 0;
  globalThis.fetch = async () => {
    outboundFetches += 1;
    throw new Error("Gemini grounded updates must be opt-in.");
  };

  try {
    const env = {
      ALLOWED_ORIGINS: "https://easeconsultancy.in",
      GEMINI_API_KEY: "test-only-secret-must-not-be-used",
      RATE_LIMITER: { limit: async () => ({ success: true })
      }
    };
    const response = await worker.fetch(new Request("https://worker.test/api/updates", {
      method: "POST",
      headers: { Origin: "https://easeconsultancy.in", "Content-Type": "application/json" },
      body: JSON.stringify({ language: "en" })
    }), env);

    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.liveSearchEnabled, false);
    assert.match(payload.answer, /Live regulatory search is not enabled in this free-model configuration/i);
    assert.equal(outboundFetches, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
