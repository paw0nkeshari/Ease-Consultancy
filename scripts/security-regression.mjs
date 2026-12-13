import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { handleDriveDocumentUpload } from "../ease-ai-worker/drive-storage.js";

const workerSource = await readFile(new URL("../ease-ai-worker/index.js", import.meta.url), "utf8");
const driveSource = await readFile(new URL("../ease-ai-worker/drive-storage.js", import.meta.url), "utf8");
const securityTxt = await readFile(new URL("../.well-known/security.txt", import.meta.url), "utf8");
const jekyllConfig = await readFile(new URL("../_config.yml", import.meta.url), "utf8");

test("AI JSON endpoint retains its strict streaming request cap", () => {
  assert.match(workerSource, /const limit = 18_000/);
  assert.match(workerSource, /request\.body\.getReader\(\)/);
  assert.ok(workerSource.includes("Content-Type must be application/json."));
});

test("document intake enforces a stream cap before multipart parsing", () => {
  assert.match(driveSource, /function limitedRequestBody\(request, maxBytes\)/);
  assert.match(driveSource, /const boundedRequest = limitedRequestBody\(request, MAX_TOTAL_BYTES \+ 256_000\)/);
  assert.match(driveSource, /form = await boundedRequest\.formData\(\)/);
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
