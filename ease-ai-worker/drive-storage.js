function expectedDriveOwner(env) {
  const value = String(env.DRIVE_OWNER_EMAIL || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new Error("The secure document-storage owner is not configured.");
  }
  return value;
}
const DRIVE_REDIRECT_URI = "https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/drive/oauth/callback";
const DRIVE_SCOPE = "openid email https://www.googleapis.com/auth/drive.file";
const MAX_FILES = 8;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const TRACKING_SHEET_TITLE = "Ease Consultancy | Client Enquiry Register";
const TRACKING_TAB_TITLE = "Client Submissions";
const TRACKING_SHEET_LOCALE = "en";
const TRACKING_HEADERS = Object.freeze([
  "Submitted At (IST)", "Submission Reference", "Customer Name", "Email", "Mobile",
  "Service Required", "Enquiry Details", "Source Page", "Documents Count", "Document Names",
  "Document 1 (Private)", "Document 2 (Private)", "Document 3 (Private)", "Document 4 (Private)",
  "Document 5 (Private)", "Document 6 (Private)", "Document 7 (Private)", "Document 8 (Private)",
  "Private Drive Folder", "Total Upload Size (MB)", "Submission Status",
  "Service Status", "Service Completed At (IST)", "Retention Review Due At (IST)",
  "Owner Retention Review Decision", "Retention Review Status (Auto)",
  "Next Retention Review Date (IST)", "Owner Review Note (no unnecessary customer details)"
]);
const RETENTION_TRACKING_SCHEMA_VERSION = "retention-review-90-days-v1";
const SECURITY_HEADERS = Object.freeze({
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
});

function driveJson(data, status = 200, cors = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors }
  });
}

function base64UrlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value) {
  const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function tokenEncryptionKey(env) {
  const raw = base64UrlDecode(env.DRIVE_TOKEN_ENCRYPTION_KEY || "");
  if (raw.byteLength !== 32) throw new Error("Drive token encryption is not configured.");
  return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function encryptDriveToken(env, value) {
  const key = await tokenEncryptionKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
  const combined = new Uint8Array(iv.byteLength + encrypted.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(encrypted), iv.byteLength);
  return base64UrlEncode(combined);
}

async function decryptDriveToken(env, value) {
  const key = await tokenEncryptionKey(env);
  const combined = base64UrlDecode(value);
  if (combined.byteLength < 29) throw new Error("Stored Drive authorisation is invalid.");
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  return JSON.parse(new TextDecoder().decode(plain));
}

function safeDriveText(value, maxLength) {
  return String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function htmlResponse(title, message, success = false) {
  const safeTitle = title.replace(/[&<>"]/g, "");
  const safeMessage = message.replace(/[&<>"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
  const body = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle}</title><body style="font:16px/1.6 system-ui,sans-serif;max-width:620px;margin:12vh auto;padding:24px;color:#18251e"><h1>${safeTitle}</h1><p>${safeMessage}</p><p><a href="https://drive.google.com/drive/u/0/my-drive">Open Google Drive</a></p></body></html>`;
  return new Response(body, {
    status: success ? 200 : 400,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      ...SECURITY_HEADERS,
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    }
  });
}

async function googleTokenRequest(fields) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
    body: new URLSearchParams(fields)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    throw new Error("Google authorisation failed. Check the OAuth client configuration and try again.");
  }
  return data;
}

async function driveAccessToken(env) {
  if (!env.DRIVE_TOKEN_STORE || !env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET) {
    throw new Error("Google Drive connection is not configured yet.");
  }
  const encrypted = await env.DRIVE_TOKEN_STORE.get("google-token");
  if (!encrypted) throw new Error("Google Drive has not been connected by the document-storage owner.");
  const stored = await decryptDriveToken(env, encrypted);
  if (stored.email !== expectedDriveOwner(env) || !stored.refreshToken) {
    throw new Error("The configured Google Drive owner does not match the approved storage account.");
  }
  const token = await googleTokenRequest({
    client_id: env.GOOGLE_OAUTH_CLIENT_ID,
    client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
    refresh_token: stored.refreshToken,
    grant_type: "refresh_token"
  });
  return token.access_token;
}

async function driveApi(accessToken, path, options = {}) {
  const response = await fetch("https://www.googleapis.com/drive/v3" + path, {
    method: options.method || "GET",
    headers: {
      "Authorization": "Bearer " + accessToken,
      ...(options.body ? { "Content-Type": "application/json" } : {})
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {})
  });
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error("Google Drive could not complete the document operation.");
    error.status = 502;
    throw error;
  }
  return data;
}

async function ensureDriveRoot(env, accessToken) {
  let id = await env.DRIVE_TOKEN_STORE.get("drive-root-folder-id");
  if (id) return id;
  const folder = await driveApi(accessToken, "/files?fields=id,name,mimeType", {
    method: "POST",
    body: { name: "Ease Consultancy - Customer Documents", mimeType: "application/vnd.google-apps.folder" }
  });
  if (!folder.id) throw new Error("Google Drive did not create the private storage folder.");
  await env.DRIVE_TOKEN_STORE.put("drive-root-folder-id", folder.id);
  return folder.id;
}

async function ensureNamedDriveChildFolder(env, accessToken, rootId, storageKey, folderName) {
  let id = await env.DRIVE_TOKEN_STORE.get(storageKey);
  if (id) return id;

  const query = new URLSearchParams({
    q: "'" + rootId + "' in parents and name = '" + folderName + "' and mimeType = 'application/vnd.google-apps.folder' and trashed = false",
    pageSize: "10",
    fields: "files(id,name,mimeType)"
  });
  const existing = await driveApi(accessToken, "/files?" + query.toString());
  let folder = Array.isArray(existing.files)
    ? existing.files.find(item => item && item.mimeType === "application/vnd.google-apps.folder" && item.name === folderName)
    : null;

  if (!folder) {
    folder = await driveApi(accessToken, "/files?fields=id,name,mimeType", {
      method: "POST",
      body: { name: folderName, mimeType: "application/vnd.google-apps.folder", parents: [rootId] }
    });
  }
  if (!folder.id) throw new Error("Google Drive could not create the private document-handling folder.");
  await env.DRIVE_TOKEN_STORE.put(storageKey, folder.id);
  return folder.id;
}

async function ensureDriveQuarantineFolder(env, accessToken, rootId) {
  return ensureNamedDriveChildFolder(
    env, accessToken, rootId, "drive-quarantine-folder-id", "Pending Malware Scan - Quarantine"
  );
}

async function ensureDriveClearedFolder(env, accessToken, rootId) {
  return ensureNamedDriveChildFolder(
    env, accessToken, rootId, "drive-cleared-folder-id", "Malware Scan Cleared - Ready for Review"
  );
}

const RETENTION_REPORT_KEY = "retention-dry-run:latest";
const RETENTION_REPORT_TTL_SECONDS = 90 * 24 * 60 * 60;
const RETENTION_HOLD_REGISTER_KEY = "legal-holds:v1";
const MAX_RETENTION_FOLDERS = 500;

/**
 * Parses a separately protected, owner-maintained legal-hold register.
 * A missing, malformed or unreviewed register is never interpreted as "no holds".
 */
export function parseRetentionLegalHoldRegister(rawValue) {
  if (rawValue === null || rawValue === undefined || rawValue === "") {
    return { status: "missing", reviewedAt: null, folderIds: new Set() };
  }

  let value;
  try {
    value = typeof rawValue === "string" ? JSON.parse(rawValue) : rawValue;
  } catch (_) {
    return { status: "invalid", reviewedAt: null, folderIds: new Set() };
  }

  if (!value || typeof value !== "object" || Array.isArray(value) ||
      value.schemaVersion !== 1 ||
      typeof value.reviewedAt !== "string" ||
      !Number.isFinite(Date.parse(value.reviewedAt)) ||
      !Array.isArray(value.folderIds) ||
      value.folderIds.length > MAX_RETENTION_FOLDERS) {
    return { status: "invalid", reviewedAt: null, folderIds: new Set() };
  }

  const folderIds = value.folderIds;
  if (folderIds.some(id => typeof id !== "string" || !/^[A-Za-z0-9_-]{1,256}$/.test(id)) ||
      new Set(folderIds).size !== folderIds.length) {
    return { status: "invalid", reviewedAt: null, folderIds: new Set() };
  }

  return {
    status: "configured",
    reviewedAt: value.reviewedAt,
    folderIds: new Set(folderIds)
  };
}

/**
 * Applies hold exclusions before age-band reporting. This remains report-only:
 * even a valid register never makes a folder eligible for automatic deletion.
 */
export function summarizeRetentionFolders(folders, generatedAt, legalHoldRegister, truncated = false) {
  const ageBuckets = {
    "0-30-days": 0,
    "31-90-days": 0,
    "91-180-days": 0,
    "181-365-days": 0,
    "366-plus-days": 0
  };
  let unknownCreatedTime = 0;
  let olderThan90Days = 0;
  let olderThan180Days = 0;
  let olderThan365Days = 0;
  let legalHoldFoldersExcluded = 0;
  const scannedFolderIds = new Set(folders.map(folder => String(folder?.id || "")));

  for (const folder of folders) {
    if (legalHoldRegister.status === "configured" && legalHoldRegister.folderIds.has(folder.id)) {
      legalHoldFoldersExcluded += 1;
      continue;
    }
    const created = Date.parse(folder.createdTime || "");
    if (!Number.isFinite(created)) {
      unknownCreatedTime += 1;
      continue;
    }
    const ageDays = Math.max(0, Math.floor((generatedAt.getTime() - created) / 86_400_000));
    if (ageDays <= 30) ageBuckets["0-30-days"] += 1;
    else if (ageDays <= 90) ageBuckets["31-90-days"] += 1;
    else if (ageDays <= 180) ageBuckets["91-180-days"] += 1;
    else if (ageDays <= 365) ageBuckets["181-365-days"] += 1;
    else ageBuckets["366-plus-days"] += 1;
    if (ageDays > 90) olderThan90Days += 1;
    if (ageDays > 180) olderThan180Days += 1;
    if (ageDays > 365) olderThan365Days += 1;
  }

  const unmatchedLegalHoldEntries = legalHoldRegister.status === "configured"
    ? [...legalHoldRegister.folderIds].filter(id => !scannedFolderIds.has(id)).length
    : null;
  const legalHoldReviewRequired = legalHoldRegister.status !== "configured" ||
    unmatchedLegalHoldEntries > 0;
  const retentionReviewBlocked = legalHoldReviewRequired || truncated || unknownCreatedTime > 0;

  return {
    scannedSubmissionFolders: folders.length,
    unknownCreatedTime,
    ageBuckets,
    olderThan90Days,
    olderThan180Days,
    olderThan365Days,
    legalHoldRegisterStatus: legalHoldRegister.status,
    legalHoldRegisterReviewedAt: legalHoldRegister.reviewedAt,
    registeredLegalHoldFolders: legalHoldRegister.status === "configured" ? legalHoldRegister.folderIds.size : null,
    legalHoldFoldersExcluded,
    unmatchedLegalHoldEntries,
    legalHoldReviewRequired,
    retentionReviewBlocked,
    truncated,
    deletionReady: false
  };
}

async function listChildFoldersForRetention(accessToken, parentId, limit = MAX_RETENTION_FOLDERS) {
  const folders = [];
  let pageToken = "";
  let truncated = false;
  let pageCount = 0;

  do {
    const remaining = limit - folders.length;
    if (remaining <= 0) {
      truncated = true;
      break;
    }
    const params = new URLSearchParams({
      q: "'" + parentId + "' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false",
      pageSize: String(Math.min(100, remaining)),
      orderBy: "createdTime",
      fields: "nextPageToken,files(id,createdTime,mimeType)"
    });
    if (pageToken) params.set("pageToken", pageToken);
    const page = await driveApi(accessToken, "/files?" + params.toString());
    if (Array.isArray(page.files)) folders.push(...page.files.filter(item =>
      item && item.id && item.mimeType === "application/vnd.google-apps.folder"
    ));
    pageToken = String(page.nextPageToken || "");
    pageCount += 1;
    if (pageToken && pageCount >= 5) truncated = true;
  } while (pageToken && pageCount < 5 && folders.length < limit);

  return { folders, truncated };
}

/**
 * Reports age bands for app-created customer submission folders.
 * This function is deliberately read-only: it never deletes or moves Drive data.
 */
export async function runDriveRetentionDryRun(env, scheduledAt = Date.now()) {
  if (!env.DRIVE_TOKEN_STORE) throw new Error("Drive storage is not configured for the retention report.");

  const accessToken = await driveAccessToken(env);
  const rootId = await ensureDriveRoot(env, accessToken);
  let customerRegisterSchemaStatus = "not-checked";
  try {
    const migration = await ensureRetentionRegisterSchema(env, accessToken, rootId);
    customerRegisterSchemaStatus = migration.status;
  } catch (error) {
    customerRegisterSchemaStatus = "migration-failed";
    console.error(JSON.stringify({
      event: "customer_register_schema_migration_blocked",
      status: customerRegisterSchemaStatus,
      failureCode: String(error?.code || "register_migration_failed").slice(0, 100),
      providerStatus: String(error?.providerStatus || "").slice(0, 80),
      providerReasons: Array.isArray(error?.providerReasons) ? error.providerReasons.slice(0, 3) : [],
      operation: String(error?.operation || "").slice(0, 100)
    }));
  }
  const quarantineId = await env.DRIVE_TOKEN_STORE.get("drive-quarantine-folder-id");
  const clearedId = await env.DRIVE_TOKEN_STORE.get("drive-cleared-folder-id");
  const rootListing = await listChildFoldersForRetention(accessToken, rootId, MAX_RETENTION_FOLDERS);
  const submissionFolders = rootListing.folders.filter(folder =>
    folder.id !== quarantineId && folder.id !== clearedId
  );
  let truncated = rootListing.truncated;

  for (const containerId of [quarantineId, clearedId]) {
    if (!containerId) continue;
    const remaining = MAX_RETENTION_FOLDERS - submissionFolders.length;
    if (remaining <= 0) {
      truncated = true;
      break;
    }
    const nested = await listChildFoldersForRetention(accessToken, containerId, remaining);
    submissionFolders.push(...nested.folders);
    truncated = truncated || nested.truncated;
  }

  const scheduledMillis = Number(scheduledAt);
  const generatedAt = new Date(Number.isFinite(scheduledMillis) ? scheduledMillis : Date.now());
  const legalHoldRegisterValue = env.RETENTION_HOLD_STORE && typeof env.RETENTION_HOLD_STORE.get === "function"
    ? await env.RETENTION_HOLD_STORE.get(RETENTION_HOLD_REGISTER_KEY)
    : null;
  const legalHoldRegister = parseRetentionLegalHoldRegister(legalHoldRegisterValue);
  const summary = summarizeRetentionFolders(submissionFolders, generatedAt, legalHoldRegister, truncated);

  const report = {
    schemaVersion: 1,
    generatedAt: generatedAt.toISOString(),
    mode: "dry-run-only",
    retentionPolicy: "not-approved",
    customerRegisterSchemaStatus,
    ...summary,
    deletionsPerformed: 0,
    note: "Age bands are for inventory only. The 90-day service-completion review is tracked in the private register. A missing or unverified legal-hold register blocks retention review. This report does not delete or move customer data."
  };

  await env.DRIVE_TOKEN_STORE.put(
    RETENTION_REPORT_KEY,
    JSON.stringify(report),
    { expirationTtl: RETENTION_REPORT_TTL_SECONDS }
  );
  console.log(JSON.stringify({
    event: "retention_dry_run_completed",
    scannedSubmissionFolders: report.scannedSubmissionFolders,
    unknownCreatedTime: report.unknownCreatedTime,
    legalHoldRegisterStatus: report.legalHoldRegisterStatus,
    legalHoldFoldersExcluded: report.legalHoldFoldersExcluded,
    legalHoldReviewRequired: report.legalHoldReviewRequired,
    truncated: report.truncated,
    deletionsPerformed: 0
  }));
  return report;
}


async function sheetsApi(accessToken, path, options = {}) {
  const response = await fetch("https://sheets.googleapis.com/v4" + path, {
    method: options.method || "GET",
    headers: {
      "Authorization": "Bearer " + accessToken,
      ...(options.body ? { "Content-Type": "application/json" } : {})
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const providerMessage = String(data?.error?.message || "");
    const providerStatus = String(data?.error?.status || "").slice(0, 80);
    const apiDisabled = /has not been used in project|API.*disabled|has been disabled|not enabled|accessnotconfigured/i.test(providerMessage);
    const permissionDenied = response.status === 401 ||
      providerStatus === "PERMISSION_DENIED" ||
      /insufficient.*scope|insufficient.*permission|permission denied|unauthorized|access denied/i.test(providerMessage);
    const failureCode = apiDisabled
      ? "google_sheets_api_disabled"
      : permissionDenied
        ? "google_sheets_access_denied"
        : "google_sheets_api_error";
    console.error(JSON.stringify({
      event: "customer_register_api_error",
      provider: "google-sheets",
      httpStatus: response.status,
      code: failureCode
    }));
    const providerReasons = Array.isArray(data?.error?.errors)
      ? [...new Set(data.error.errors.map(item => String(item?.reason || "").trim()).filter(Boolean))].slice(0, 3)
      : [];
    const providerFieldViolations = Array.isArray(data?.error?.details)
      ? data.error.details.flatMap(detail => Array.isArray(detail?.fieldViolations)
          ? detail.fieldViolations.map(item => ({
              field: safeDriveText(item?.field, 100),
              description: safeDriveText(item?.description, 180)
            }))
          : []).filter(item => item.field || item.description).slice(0, 3)
      : [];
    const safeProviderMessage = path.includes(":batchUpdate")
      ? safeDriveText(providerMessage, 220)
          .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/gi, "[redacted-email]")
          .replace(/\\b[A-Za-z0-9_-]{24,}\\b/g, "[redacted-id]")
      : "";
    const operation = (options.method || "GET").toUpperCase() + " " + (
      options.operationLabel ||
      (path.includes(":batchUpdate") ? "spreadsheet.batchUpdate" :
      path.includes("/values/") ? "spreadsheet.values" :
      path.includes("/spreadsheets?") ? "spreadsheet.create" :
      path.includes("/spreadsheets/") ? "spreadsheet.get" :
      "sheets.request")
    );
    console.error(JSON.stringify({
      event: "google_sheets_api_error",
      httpStatus: response.status,
      providerStatus: providerStatus || "unspecified",
      providerReasons,
      providerFieldViolations,
      ...(safeProviderMessage ? { providerMessage: safeProviderMessage } : {}),
      failureCode,
      operation
    }));
    const error = new Error((apiDisabled
      ? "Google Sheets API is not enabled for the customer register."
      : permissionDenied
        ? "The existing Google authorisation cannot access the customer register."
        : "Google Sheets could not update the customer register.") +
      " HTTP " + response.status + (providerStatus ? " (" + providerStatus + ")" : ""));
    error.status = 503;
    error.code = failureCode;
    error.providerStatus = providerStatus;
    error.providerReasons = providerReasons;
    error.operation = operation;
    error.publicMessage = apiDisabled
      ? "Google Sheets API is not enabled for the document register. Enable Google Sheets API in the Ease Consultancy storage project, then retry. Your details and selected files remain in this form."
      : permissionDenied
        ? "The document-storage Google account is not authorised to update the customer register. Verify its Google Sheets access, then retry. Your details and selected files remain in this form."
        : "The secure Google Sheets register is temporarily unavailable. Please verify the Sheets API is enabled, then retry. Your details and selected files remain in this form.";
    throw error;
  }
  return data;
}

const TRACKING_UPLOAD_SCHEMA_VERSION = "client-intake-28-columns-v1";
const TRACKING_FORMAT_RETRY_KEY = "customer-tracking-formatting-deferred-v1";

async function customerTrackingHeadersMatch(accessToken, spreadsheetId) {
  const range = encodeURIComponent("'" + TRACKING_TAB_TITLE + "'!A4:AB4");
  const current = await sheetsApi(accessToken,
    "/spreadsheets/" + encodeURIComponent(spreadsheetId) + "/values/" + range
  );
  const row = Array.isArray(current.values?.[0]) ? current.values[0] : [];
  return TRACKING_HEADERS.every((header, index) => String(row[index] ?? "").trim() === header);
}

async function recordTrackingFormattingDeferred(env, error) {
  console.error(JSON.stringify({
    event: "customer_register_formatting_deferred",
    code: String(error?.code || "google_sheets_formatting_failed").slice(0, 100),
    providerStatus: String(error?.providerStatus || "").slice(0, 80),
    operation: String(error?.operation || "spreadsheet.formatting").slice(0, 120)
  }));
  try {
    await env.DRIVE_TOKEN_STORE.put(TRACKING_FORMAT_RETRY_KEY, "1", { expirationTtl: 1800 });
  } catch (_) {
    // A diagnostic backoff flag is best-effort; it must not block a verified register.
  }
}

async function ensureCustomerTrackingSheet(env, accessToken, rootId) {
  const cachedSheetId = await env.DRIVE_TOKEN_STORE.get("customer-tracking-sheet-id");
  if (cachedSheetId) {
    let headersMatch = await customerTrackingHeadersMatch(accessToken, cachedSheetId);
    if (!headersMatch) {
      // Do not append into a sheet whose header/data layout is uncertain.
      await formatCustomerTrackingSheet(accessToken, cachedSheetId, expectedDriveOwner(env));
      headersMatch = await customerTrackingHeadersMatch(accessToken, cachedSheetId);
      if (!headersMatch) {
        const error = new Error("The customer register columns could not be verified. No customer data was appended.");
        error.status = 503;
        error.code = "customer_register_headers_unverified";
        throw error;
      }
    }

    await env.DRIVE_TOKEN_STORE.put("customer-tracking-upload-schema-version", TRACKING_UPLOAD_SCHEMA_VERSION);
    const schemaVersion = await env.DRIVE_TOKEN_STORE.get("customer-tracking-schema-version");
    const formattingDeferred = await env.DRIVE_TOKEN_STORE.get(TRACKING_FORMAT_RETRY_KEY);
    if (schemaVersion !== RETENTION_TRACKING_SCHEMA_VERSION && !formattingDeferred) {
      try {
        await formatCustomerTrackingSheet(accessToken, cachedSheetId, expectedDriveOwner(env));
        await env.DRIVE_TOKEN_STORE.put("customer-tracking-schema-version", RETENTION_TRACKING_SCHEMA_VERSION);
        await env.DRIVE_TOKEN_STORE.delete(TRACKING_FORMAT_RETRY_KEY);
      } catch (error) {
        // Styling and retention protections must not block a valid enquiry row
        // once the existing customer columns have been verified.
        await recordTrackingFormattingDeferred(env, error);
      }
    }
    return cachedSheetId;
  }

  let spreadsheetId = "";
  try {
    const created = await sheetsApi(accessToken, "/spreadsheets", {
      method: "POST",
      body: {
        properties: { title: TRACKING_SHEET_TITLE, locale: TRACKING_SHEET_LOCALE, timeZone: "Asia/Kolkata" },
        sheets: [{
          properties: {
            title: TRACKING_TAB_TITLE,
            gridProperties: { frozenRowCount: 4, hideGridlines: true, columnCount: 28 },
            tabColor: { red: 0.04, green: 0.12, blue: 0.20 }
          }
        }]
      }
    });
    spreadsheetId = String(created.spreadsheetId || "");
    if (!spreadsheetId) throw new Error("Google Sheets did not return a spreadsheet ID.");

    const file = await driveApi(accessToken, "/files/" + encodeURIComponent(spreadsheetId) + "?fields=id,parents");
    const parents = Array.isArray(file.parents) ? file.parents : [];
    const move = new URLSearchParams({ addParents: rootId, fields: "id,parents" });
    if (parents.length) move.set("removeParents", parents.join(","));
    await driveApi(accessToken, "/files/" + encodeURIComponent(spreadsheetId) + "?" + move.toString(), {
      method: "PATCH",
      body: {}
    });

    const brandValues = [
      ["EASE CONSULTANCY"],
      ["CLIENT SUBMISSION REGISTER  |  CUSTOMER ENQUIRY & DOCUMENT INTAKE"],
      ["PRIVATE STAFF REGISTER  •  Staff: update V (Service Status); when Completed, enter W (actual completion date/time in IST). X calculates +90 days. Owner only: Y:AB review fields. No automatic deletion."]
    ];
    const brandRange = encodeURIComponent("'" + TRACKING_TAB_TITLE + "'!A1:A3");
    await sheetsApi(accessToken,
      "/spreadsheets/" + encodeURIComponent(spreadsheetId) + "/values/" + brandRange + "?valueInputOption=RAW",
      { method: "PUT", body: { majorDimension: "ROWS", values: brandValues } }
    );
    const headerRange = encodeURIComponent("'" + TRACKING_TAB_TITLE + "'!A4:AB4");
    await sheetsApi(accessToken,
      "/spreadsheets/" + encodeURIComponent(spreadsheetId) + "/values/" + headerRange + "?valueInputOption=RAW",
      { method: "PUT", body: { majorDimension: "ROWS", values: [TRACKING_HEADERS] } }
    );

    // Persist the verified base register before optional styling/protection work.
    // A transient formatting error must never delete this register or block
    // an otherwise valid customer submission.
    await env.DRIVE_TOKEN_STORE.put("customer-tracking-sheet-id", spreadsheetId);
    await env.DRIVE_TOKEN_STORE.put("customer-tracking-upload-schema-version", TRACKING_UPLOAD_SCHEMA_VERSION);

    try {
      await formatCustomerTrackingSheet(accessToken, spreadsheetId, expectedDriveOwner(env));
      await env.DRIVE_TOKEN_STORE.put("customer-tracking-schema-version", RETENTION_TRACKING_SCHEMA_VERSION);
      await env.DRIVE_TOKEN_STORE.delete(TRACKING_FORMAT_RETRY_KEY);
    } catch (error) {
      await recordTrackingFormattingDeferred(env, error);
    }
    return spreadsheetId;
  } catch (error) {
    // Only remove a partially-created spreadsheet before it has been marked as
    // the verified, upload-ready register. Once cached, preserve it for retry.
    const uploadReadyId = await env.DRIVE_TOKEN_STORE.get("customer-tracking-sheet-id");
    if (spreadsheetId && uploadReadyId !== spreadsheetId) await deleteDriveFile(accessToken, spreadsheetId);
    throw error;
  }
}

async function appendCustomerTrackingRow(accessToken, spreadsheetId, row) {
  const range = encodeURIComponent("'" + TRACKING_TAB_TITLE + "'!A4:W");
  const result = await sheetsApi(accessToken,
    "/spreadsheets/" + encodeURIComponent(spreadsheetId) + "/values/" + range +
      ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
    {
      method: "POST",
      body: { majorDimension: "ROWS", values: [row] }
    }
  );
  if (result.updates && Number(result.updates.updatedRows) !== 1) {
    throw new Error("Google Sheets did not confirm the customer-register row.");
  }
  return result;
}

async function formatCustomerTrackingSheet(accessToken, spreadsheetId, ownerEmail) {
  const approvedOwnerEmail = String(ownerEmail || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(approvedOwnerEmail)) {
    throw new Error("The approved document-storage owner is required to protect retention formula columns.");
  }
  const spreadsheetPath = "/spreadsheets/" + encodeURIComponent(spreadsheetId);
  const fields = encodeURIComponent("sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)),bandedRanges(bandedRangeId,range),merges,conditionalFormats,protectedRanges(protectedRangeId,range,description))");
  const readSpreadsheet = () => sheetsApi(accessToken, spreadsheetPath + "?fields=" + fields);
  let spreadsheet = await readSpreadsheet();
  const sheet = (spreadsheet.sheets || []).find(item => item.properties?.title === TRACKING_TAB_TITLE);
  if (!sheet) throw new Error("The customer register tab could not be found.");

  const sheetId = sheet.properties.sheetId;
  await sheetsApi(accessToken, spreadsheetPath + ":batchUpdate", {
    method: "POST",
    operationLabel: "customer-register.initial-grid-properties",
    body: {
      requests: [{
        updateSheetProperties: {
          properties: { sheetId, gridProperties: { columnCount: 28 } },
          fields: "gridProperties.columnCount"
        }
      }]
    }
  });
  const headerRange = encodeURIComponent("'" + TRACKING_TAB_TITLE + "'!A1:AB4");
  const current = await sheetsApi(accessToken, spreadsheetPath + "/values/" + headerRange);
  const rows = Array.isArray(current.values) ? current.values : [];
  const isHeader = row => Array.isArray(row) && row[0] === TRACKING_HEADERS[0];
  const alreadyBranded = rows[0]?.[0] === "EASE CONSULTANCY" && isHeader(rows[3]);
  const headerAlreadyMoved = isHeader(rows[3]);
  const currentHeaderRow = headerAlreadyMoved ? rows[3] : rows[0];
  const expectedRetentionHeaders = TRACKING_HEADERS.slice(21);
  const existingRetentionHeaders = expectedRetentionHeaders.map((_, index) =>
    String(currentHeaderRow?.[21 + index] || "").trim()
  );
  const hasExistingRetentionHeaders = existingRetentionHeaders.some(Boolean);
  if (hasExistingRetentionHeaders &&
      expectedRetentionHeaders.some((header, index) => existingRetentionHeaders[index] !== header)) {
    throw new Error("The private register already has different columns after Submission Status. No retention migration was applied; review the sheet before retrying.");
  }
  if (!hasExistingRetentionHeaders) {
    const existingExtraCells = await sheetsApi(
      accessToken,
      spreadsheetPath + "/values/" + encodeURIComponent("'" + TRACKING_TAB_TITLE + "'!V5:AB")
    );
    const hasExistingExtraData = (existingExtraCells.values || []).some(row =>
      Array.isArray(row) && row.some(value => String(value ?? "").trim() !== "")
    );
    if (hasExistingExtraData) {
      throw new Error("The private register contains data after Submission Status. No retention migration was applied; review the sheet before retrying.");
    }
  }

  if (!alreadyBranded && !headerAlreadyMoved) {
    if (!isHeader(rows[0])) {
      throw new Error("The register header does not match the expected customer-submission columns; no data was changed.");
    }
    await sheetsApi(accessToken, spreadsheetPath + ":batchUpdate", {
      method: "POST",
      operationLabel: "customer-register.insert-brand-rows",
      body: {
        requests: [{
          insertDimension: {
            range: { sheetId, dimension: "ROWS", startIndex: 0, endIndex: 3 },
            inheritFromBefore: false
          }
        }]
      }
    });
  }

  const brandValues = [
    ["EASE CONSULTANCY"],
    ["CLIENT SUBMISSION REGISTER  |  CUSTOMER ENQUIRY & DOCUMENT INTAKE"],
    ["PRIVATE STAFF REGISTER  •  Staff: update V (Service Status); when Completed, enter W (actual completion date/time in IST). X calculates +90 days. Owner only: Y:AB review fields. No automatic deletion."]
  ];
  const brandRange = encodeURIComponent("'" + TRACKING_TAB_TITLE + "'!A1:A3");
  await sheetsApi(accessToken, spreadsheetPath + "/values/" + brandRange + "?valueInputOption=RAW", {
    method: "PUT",
    body: { majorDimension: "ROWS", values: brandValues }
  });
  const headerWriteRange = encodeURIComponent("'" + TRACKING_TAB_TITLE + "'!A4:AB4");
  await sheetsApi(accessToken, spreadsheetPath + "/values/" + headerWriteRange + "?valueInputOption=RAW", {
    method: "PUT",
    body: { majorDimension: "ROWS", values: [TRACKING_HEADERS] }
  });

  spreadsheet = await readSpreadsheet();
  const updatedSheet = (spreadsheet.sheets || []).find(item => item.properties?.title === TRACKING_TAB_TITLE);
  if (!updatedSheet) throw new Error("The customer register tab could not be reloaded.");
  const props = updatedSheet.properties;
  const rowCount = Math.max(250, Number(props.gridProperties?.rowCount || 1000));
  const existingBandings = updatedSheet.bandedRanges || [];
  const existingConditionalRules = updatedSheet.conditionalFormats || [];

  const navy = { red: 0.043, green: 0.122, blue: 0.200 };
  const blue = { red: 0.090, green: 0.412, blue: 0.667 };
  const gold = { red: 0.784, green: 0.608, blue: 0.235 };
  const white = { red: 1, green: 1, blue: 1 };
  const ink = { red: 0.090, green: 0.165, blue: 0.235 };
  const muted = { red: 0.365, green: 0.431, blue: 0.510 };
  const pale = { red: 0.953, green: 0.969, blue: 0.988 };
  const bodyRange = { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 0, endColumnIndex: 28 };
  const headerRow = { sheetId, startRowIndex: 3, endRowIndex: 4, startColumnIndex: 0, endColumnIndex: 28 };
  const requests = [
    {
      updateSheetProperties: {
        properties: {
          sheetId,
          gridProperties: { frozenRowCount: 4, hideGridlines: true, columnCount: 28 },
          tabColor: navy
        },
        fields: "gridProperties.frozenRowCount,gridProperties.hideGridlines,gridProperties.columnCount,tabColor"
      }
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 28 },
        cell: { userEnteredFormat: {
          backgroundColor: navy,
          horizontalAlignment: "LEFT",
          verticalAlignment: "MIDDLE",
          textFormat: { fontFamily: "Arial", fontSize: 20, bold: true, foregroundColor: white }
        }},
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,textFormat)"
      }
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 28 },
        cell: { userEnteredFormat: {
          backgroundColor: pale,
          horizontalAlignment: "LEFT",
          verticalAlignment: "MIDDLE",
          textFormat: { fontFamily: "Arial", fontSize: 11, bold: true, foregroundColor: navy }
        }},
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,textFormat)"
      }
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 0, endColumnIndex: 28 },
        cell: { userEnteredFormat: {
          backgroundColor: { red: 0.973, green: 0.976, blue: 0.980 },
          horizontalAlignment: "LEFT",
          verticalAlignment: "MIDDLE",
          textFormat: { fontFamily: "Arial", fontSize: 9, italic: true, foregroundColor: muted }
        }},
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,textFormat)"
      }
    },
    {
      repeatCell: {
        range: headerRow,
        cell: { userEnteredFormat: {
          backgroundColor: blue,
          horizontalAlignment: "CENTER",
          verticalAlignment: "MIDDLE",
          wrapStrategy: "WRAP",
          textFormat: { fontFamily: "Arial", fontSize: 10, bold: true, foregroundColor: white }
        }},
        fields: "userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,wrapStrategy,textFormat)"
      }
    },
    {
      repeatCell: {
        range: bodyRange,
        cell: { userEnteredFormat: {
          verticalAlignment: "MIDDLE",
          wrapStrategy: "WRAP",
          textFormat: { fontFamily: "Arial", fontSize: 10, foregroundColor: ink }
        }},
        fields: "userEnteredFormat(verticalAlignment,wrapStrategy,textFormat)"
      }
    },
    {
      updateBorders: {
        range: headerRow,
        bottom: { style: "SOLID_MEDIUM", color: gold },
        innerVertical: { style: "SOLID", color: { red: 0.80, green: 0.86, blue: 0.92 } }
      }
    },
    { unmergeCells: { range: { sheetId, startRowIndex: 0, endRowIndex: 3, startColumnIndex: 0, endColumnIndex: 28 } } },
    {
      setBasicFilter: {
        filter: { range: { sheetId, startRowIndex: 3, endRowIndex: rowCount, startColumnIndex: 0, endColumnIndex: 28 } }
      }
    },
    {
      setDataValidation: {
        range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 20, endColumnIndex: 21 },
        rule: {
          condition: {
            type: "ONE_OF_LIST",
            values: [
              { userEnteredValue: "Received — pending initial review" },
              { userEnteredValue: "Under Review" },
              { userEnteredValue: "Awaiting Customer" },
              { userEnteredValue: "Completed" },
              { userEnteredValue: "Closed" },
              { userEnteredValue: "Declined" }
            ]
          },
          strict: true,
          showCustomUi: true,
          inputMessage: "Select the latest internal review status."
        }
      }
    },
    {
      addConditionalFormatRule: {
        index: 0,
        rule: {
          ranges: [{ sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 20, endColumnIndex: 21 }],
          booleanRule: {
            condition: { type: "TEXT_CONTAINS", values: [{ userEnteredValue: "pending" }] },
            format: { backgroundColor: { red: 1, green: 0.953, blue: 0.835 }, textFormat: { foregroundColor: { red: 0.55, green: 0.32, blue: 0.03 }, bold: true } }
          }
        }
      }
    },
    {
      addConditionalFormatRule: {
        index: 0,
        rule: {
          ranges: [{ sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 20, endColumnIndex: 21 }],
          booleanRule: {
            condition: { type: "TEXT_CONTAINS", values: [{ userEnteredValue: "Completed" }] },
            format: { backgroundColor: { red: 0.875, green: 0.961, blue: 0.902 }, textFormat: { foregroundColor: { red: 0.10, green: 0.40, blue: 0.25 }, bold: true } }
          }
        }
      }
    },
    {
      addConditionalFormatRule: {
        index: 0,
        rule: {
          ranges: [{ sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 20, endColumnIndex: 21 }],
          booleanRule: {
            condition: { type: "TEXT_CONTAINS", values: [{ userEnteredValue: "Review" }] },
            format: { backgroundColor: { red: 0.89, green: 0.93, blue: 1 }, textFormat: { foregroundColor: { red: 0.10, green: 0.28, blue: 0.54 }, bold: true } }
          }
        }
      }
    },
    {
      addConditionalFormatRule: {
        index: 0,
        rule: {
          ranges: [{ sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 20, endColumnIndex: 21 }],
          booleanRule: {
            condition: { type: "TEXT_CONTAINS", values: [{ userEnteredValue: "Declined" }] },
            format: { backgroundColor: { red: 0.992, green: 0.89, blue: 0.88 }, textFormat: { foregroundColor: { red: 0.62, green: 0.14, blue: 0.14 }, bold: true } }
          }
        }
      }
    }
  ];

  for (const banding of existingBandings) {
    requests.unshift({ deleteBanding: { bandedRangeId: banding.bandedRangeId } });
  }
  existingConditionalRules.forEach((rule, index) => {
    const isManagedStatusRule = (rule.ranges || []).some(range =>
      range.sheetId === sheetId &&
      ((range.startColumnIndex === 20 && range.endColumnIndex === 21) ||
       (range.startColumnIndex === 25 && range.endColumnIndex === 26))
    );
    if (isManagedStatusRule) requests.unshift({ deleteConditionalFormatRule: { sheetId, index } });
  });
  requests.push({
    addBanding: {
      bandedRange: {
        range: bodyRange,
        rowProperties: {
          firstBandColor: white,
          secondBandColor: pale
        }
      }
    }
  });
  requests.push(
    { mergeCells: { range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 28 }, mergeType: "MERGE_ALL" } },
    { mergeCells: { range: { sheetId, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 28 }, mergeType: "MERGE_ALL" } },
    { mergeCells: { range: { sheetId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 0, endColumnIndex: 28 }, mergeType: "MERGE_ALL" } }
  );

  const widths = [165, 195, 165, 220, 135, 200, 330, 160, 120, 235, 155, 155, 155, 155, 155, 155, 155, 155, 250, 145, 245, 150, 185, 185, 245, 210, 185, 300];
  widths.forEach((pixelSize, index) => {
    requests.push({
      updateDimensionProperties: {
        range: { sheetId, dimension: "COLUMNS", startIndex: index, endIndex: index + 1 },
        properties: { pixelSize },
        fields: "pixelSize"
      }
    });
  });
  [
    { startIndex: 0, endIndex: 1, pixelSize: 46 },
    { startIndex: 1, endIndex: 2, pixelSize: 32 },
    { startIndex: 2, endIndex: 3, pixelSize: 22 },
    { startIndex: 3, endIndex: 4, pixelSize: 52 }
  ].forEach(row => requests.push({
    updateDimensionProperties: {
      range: { sheetId, dimension: "ROWS", startIndex: row.startIndex, endIndex: row.endIndex },
      properties: { pixelSize: row.pixelSize },
      fields: "pixelSize"
    }
  }));
  requests.push({
    repeatCell: {
      range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 10, endColumnIndex: 18 },
      cell: { userEnteredFormat: {
        textFormat: { foregroundColor: blue, underline: true },
        wrapStrategy: "WRAP",
        verticalAlignment: "MIDDLE"
      }},
      fields: "userEnteredFormat(textFormat,wrapStrategy,verticalAlignment)"
    }
  });
  requests.push({
    repeatCell: {
      range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 18, endColumnIndex: 19 },
      cell: { userEnteredFormat: {
        textFormat: { foregroundColor: blue, underline: true },
        wrapStrategy: "WRAP",
        verticalAlignment: "MIDDLE"
      }},
      fields: "userEnteredFormat(textFormat,wrapStrategy,verticalAlignment)"
    }
  });
  requests.push({
    repeatCell: {
      range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 8, endColumnIndex: 9 },
      cell: { userEnteredFormat: { horizontalAlignment: "CENTER" }},
      fields: "userEnteredFormat(horizontalAlignment)"
    }
  });
  requests.push({
    repeatCell: {
      range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 20, endColumnIndex: 21 },
      cell: { userEnteredFormat: { horizontalAlignment: "CENTER", wrapStrategy: "WRAP" }},
      fields: "userEnteredFormat(horizontalAlignment,wrapStrategy)"
    }
  });

  // Staff-maintained service status and completion timestamp drive the review date.
  // Formula columns are protected so staff cannot accidentally overwrite the 90-day calculation.
  const formulaDueDate = '=ARRAYFORMULA(IF((V5:V="Completed")*(W5:W<>""),W5:W+90,""))';
  const formulaReviewStatus = '=ARRAYFORMULA(IF(A5:A="","",IF((V5:V="Completed")*(W5:W=""),"Missing completion date",IF(X5:X="","Not scheduled",IF(TODAY()<X5:X,"Not due",IF((Y5:Y="")+(Y5:Y="Not reviewed"),"Pending owner review",IF(Y5:Y="Retain — statutory/business/legal reason",IF((AA5:AA="")+(AB5:AB=""),"Retain — next review/note required","Retain — owner decision"),"Approved — manual action only")))))))';
  requests.push(
    {
      updateSpreadsheetProperties: {
        properties: { locale: TRACKING_SHEET_LOCALE, timeZone: "Asia/Kolkata" },
        fields: "locale,timeZone"
      }
    },
    {
      setDataValidation: {
        range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 21, endColumnIndex: 22 },
        rule: {
          condition: { type: "ONE_OF_LIST", values: [
            { userEnteredValue: "Received" },
            { userEnteredValue: "In Progress" },
            { userEnteredValue: "Awaiting Customer" },
            { userEnteredValue: "Completed" },
            { userEnteredValue: "On Hold" },
            { userEnteredValue: "Cancelled" }
          ] },
          strict: true,
          showCustomUi: true,
          inputMessage: "Set the current service-work status. Select Completed only when the work is actually finished."
        }
      }
    },
    {
      setDataValidation: {
        range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 22, endColumnIndex: 23 },
        rule: {
          condition: { type: "DATE_IS_VALID" },
          strict: true,
          showCustomUi: true,
          inputMessage: "When Service Status is Completed, enter the actual completion date and time in IST. The 90-day review date is calculated automatically."
        }
      }
    },
    {
      setDataValidation: {
        range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 24, endColumnIndex: 25 },
        rule: {
          condition: { type: "ONE_OF_LIST", values: [
            { userEnteredValue: "Not reviewed" },
            { userEnteredValue: "Retain — statutory/business/legal reason" },
            { userEnteredValue: "Approved for deletion — manual action only" }
          ] },
          strict: true,
          showCustomUi: true,
          inputMessage: "Owner only: review applicable obligations and legal holds. Approval does not trigger deletion."
        }
      }
    },
    {
      setDataValidation: {
        range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 26, endColumnIndex: 27 },
        rule: {
          condition: { type: "DATE_IS_VALID" },
          strict: true,
          showCustomUi: true,
          inputMessage: "When retaining a record, enter the next review date."
        }
      }
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 22, endColumnIndex: 24 },
        cell: { userEnteredFormat: { numberFormat: { type: "DATE_TIME", pattern: "dd-mmm-yyyy hh:mm" } } },
        fields: "userEnteredFormat.numberFormat"
      }
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 26, endColumnIndex: 27 },
        cell: { userEnteredFormat: { numberFormat: { type: "DATE", pattern: "dd-mmm-yyyy" } } },
        fields: "userEnteredFormat.numberFormat"
      }
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 21, endColumnIndex: 22 },
        cell: { userEnteredFormat: { horizontalAlignment: "CENTER", wrapStrategy: "WRAP" } },
        fields: "userEnteredFormat(horizontalAlignment,wrapStrategy)"
      }
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 24, endColumnIndex: 26 },
        cell: { userEnteredFormat: { horizontalAlignment: "CENTER", wrapStrategy: "WRAP" } },
        fields: "userEnteredFormat(horizontalAlignment,wrapStrategy)"
      }
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 4, endRowIndex: 5, startColumnIndex: 23, endColumnIndex: 24 },
        cell: { userEnteredValue: { formulaValue: formulaDueDate } },
        fields: "userEnteredValue"
      }
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 4, endRowIndex: 5, startColumnIndex: 25, endColumnIndex: 26 },
        cell: { userEnteredValue: { formulaValue: formulaReviewStatus } },
        fields: "userEnteredValue"
      }
    },
    {
      addConditionalFormatRule: {
        index: 0,
        rule: {
          ranges: [{ sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 25, endColumnIndex: 26 }],
          booleanRule: {
            condition: { type: "TEXT_CONTAINS", values: [{ userEnteredValue: "Pending owner review" }] },
            format: { backgroundColor: { red: 1, green: 0.953, blue: 0.835 }, textFormat: { foregroundColor: { red: 0.55, green: 0.32, blue: 0.03 }, bold: true } }
          }
        }
      }
    },
    {
      addConditionalFormatRule: {
        index: 0,
        rule: {
          ranges: [{ sheetId, startRowIndex: 4, endRowIndex: rowCount, startColumnIndex: 25, endColumnIndex: 26 }],
          booleanRule: {
            condition: { type: "TEXT_CONTAINS", values: [{ userEnteredValue: "Missing completion date" }] },
            format: { backgroundColor: { red: 0.992, green: 0.89, blue: 0.88 }, textFormat: { foregroundColor: { red: 0.62, green: 0.14, blue: 0.14 }, bold: true } }
          }
        }
      }
    }
  );

  const existingProtectedRanges = updatedSheet.protectedRanges || [];
  const retentionProtectionDescriptions = new Set([
    "Ease Consultancy system-calculated 90-day review due date",
    "Ease Consultancy owner-only retention review fields",
    "Ease Consultancy system-calculated retention review status"
  ]);
  for (const protectedRange of existingProtectedRanges) {
    if (retentionProtectionDescriptions.has(protectedRange.description)) {
      requests.unshift({ deleteProtectedRange: { protectedRangeId: protectedRange.protectedRangeId } });
    }
  }
  requests.push(
    {
      addProtectedRange: {
        protectedRange: {
          range: { sheetId, startRowIndex: 4, startColumnIndex: 23, endColumnIndex: 24 },
          description: "Ease Consultancy system-calculated 90-day review due date",
          editors: { users: [approvedOwnerEmail] }
        }
      }
    },
    {
      addProtectedRange: {
        protectedRange: {
          range: { sheetId, startRowIndex: 4, startColumnIndex: 24, endColumnIndex: 28 },
          description: "Ease Consultancy owner-only retention review fields",
          editors: { users: [approvedOwnerEmail] }
        }
      }
    }
  );

  await sheetsApi(accessToken, spreadsheetPath + ":batchUpdate", {
    method: "POST",
    operationLabel: "customer-register.final-formatting",
    body: { requests }
  });
  await driveApi(accessToken, "/files/" + encodeURIComponent(spreadsheetId), {
    method: "PATCH",
    body: { name: "Ease Consultancy | Client Enquiry Register" }
  });
  return { tab: TRACKING_TAB_TITLE, formattedRows: Math.max(0, rowCount - 4), columns: TRACKING_HEADERS.length, brandApplied: true };
}

async function ensureRetentionRegisterSchema(env, accessToken, rootId) {
  let spreadsheetId = await env.DRIVE_TOKEN_STORE.get("customer-tracking-sheet-id");
  if (!spreadsheetId) {
    const params = new URLSearchParams({
      q: "'" + rootId + "' in parents and name = '" + TRACKING_SHEET_TITLE +
        "' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false",
      pageSize: "10",
      fields: "files(id,name,mimeType)"
    });
    const listing = await driveApi(accessToken, "/files?" + params.toString());
    const matches = Array.isArray(listing.files)
      ? listing.files.filter(file =>
          file && file.id &&
          file.name === TRACKING_SHEET_TITLE &&
          file.mimeType === "application/vnd.google-apps.spreadsheet"
        )
      : [];
    if (matches.length === 0) return { status: "register-not-found" };
    if (matches.length !== 1) return { status: "register-ambiguous" };
    spreadsheetId = matches[0].id;
    await env.DRIVE_TOKEN_STORE.put("customer-tracking-sheet-id", spreadsheetId);
  }

  const formattingDeferred = await env.DRIVE_TOKEN_STORE.get(TRACKING_FORMAT_RETRY_KEY);
  if (formattingDeferred) return { status: "formatting-deferred" };

  const schemaVersion = await env.DRIVE_TOKEN_STORE.get("customer-tracking-schema-version");
  if (schemaVersion === RETENTION_TRACKING_SCHEMA_VERSION) {
    return { status: "current" };
  }

  await formatCustomerTrackingSheet(accessToken, spreadsheetId, expectedDriveOwner(env));
  await env.DRIVE_TOKEN_STORE.put("customer-tracking-schema-version", RETENTION_TRACKING_SCHEMA_VERSION);
  return { status: "migrated" };
}

function limitedBodyResponse(request, maxBytes) {
  const rawLength = request.headers.get("Content-Length");
  if (rawLength !== null) {
    const declaredLength = Number(rawLength);
    if (!Number.isSafeInteger(declaredLength) || declaredLength < 0) {
      const error = new Error("The document submission has an invalid size header.");
      error.status = 400;
      throw error;
    }
    if (declaredLength > maxBytes) {
      const error = new Error("The submission is larger than the 20 MB total limit.");
      error.status = 413;
      throw error;
    }
  }

  if (!request.body) {
    const error = new Error("The document submission body is missing.");
    error.status = 400;
    throw error;
  }

  const reader = request.body.getReader();
  let totalBytes = 0;
  const limitedBody = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          const error = new Error("The submission is larger than the 20 MB total limit.");
          error.status = 413;
          controller.error(error);
          return;
        }
        controller.enqueue(value);
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel(reason) {
      await reader.cancel(reason).catch(() => {});
    }
  });

  const headers = new Headers(request.headers);
  headers.delete("Content-Length");
  return new Response(limitedBody, { headers });
}

function safeExtension(name) {
  return (String(name || "").split(".").pop() || "").toLowerCase();
}

async function verifyDocumentTurnstile(token, request, env) {
  if (!env.TURNSTILE_SECRET || typeof token !== "string" || token.length < 20 || token.length > 2048) return false;
  const body = new FormData();
  body.set("secret", env.TURNSTILE_SECRET);
  body.set("response", token);
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) body.set("remoteip", ip);
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(10_000)
    });
    const result = await response.json().catch(() => ({}));
    return response.ok && result.success === true && result.action === "document_upload" &&
      ["easeconsultancy.in", "www.easeconsultancy.in"].includes(String(result.hostname || "").toLowerCase());
  } catch (_) { return false; }
}

async function zipEntryNames(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minimum = Math.max(0, bytes.length - 65_557);
  const maxEntries = 1000;
  const maxEntryUncompressedBytes = 32 * 1024 * 1024;
  const maxTotalUncompressedBytes = 64 * 1024 * 1024;
  const maxCompressionRatio = 200;
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= minimum; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0) throw new Error("The Office document archive is incomplete.");

  const diskNumber = view.getUint16(eocd + 4, true);
  const centralDisk = view.getUint16(eocd + 6, true);
  const entriesOnDisk = view.getUint16(eocd + 8, true);
  const entryCount = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (diskNumber !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount ||
      entryCount === 0xffff || entryCount > maxEntries ||
      centralSize === 0xffffffff || centralOffset === 0xffffffff ||
      centralOffset + centralSize > eocd) {
    throw new Error("The Office document archive uses an unsupported or unsafe ZIP layout.");
  }

  const names = [];
  const seenNames = new Set();
  let totalUncompressedBytes = 0;
  let offset = centralOffset;
  const centralEnd = centralOffset + centralSize;
  const decoder = new TextDecoder("utf-8", { fatal: false });
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > centralEnd || view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error("The Office document archive structure is invalid.");
    }
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const diskStart = view.getUint16(offset + 34, true);
    const externalAttributes = view.getUint32(offset + 38, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);
    const end = offset + 46 + nameLength + extraLength + commentLength;
    if (end > centralEnd || nameLength === 0 || nameLength > 1024 ||
        compressedSize === 0xffffffff || uncompressedSize === 0xffffffff ||
        localHeaderOffset === 0xffffffff || diskStart !== 0 ||
        ![0, 8].includes(method)) {
      throw new Error("The Office document archive contains an invalid or unsupported entry.");
    }
    if ((flags & 0x0041) !== 0) {
      throw new Error("Encrypted Office document archives are not accepted.");
    }
    if (uncompressedSize > maxEntryUncompressedBytes ||
        totalUncompressedBytes + uncompressedSize > maxTotalUncompressedBytes ||
        (uncompressedSize > 0 && (compressedSize === 0 || uncompressedSize / compressedSize > maxCompressionRatio))) {
      throw new Error("The Office document archive exceeds safe expanded-size limits.");
    }
    totalUncompressedBytes += uncompressedSize;

    const name = decoder.decode(bytes.slice(offset + 46, offset + 46 + nameLength));
    const parts = name.replace(/\\/g, "/").split("/");
    const lowerName = name.toLowerCase();
    if (name.startsWith("/") || /^[A-Za-z]:/.test(name) ||
        parts.includes("..") || name.includes("\\") ||
        name.includes("\u0000") || name.includes(":") || seenNames.has(lowerName)) {
      throw new Error("The Office document archive contains an unsafe or duplicate path.");
    }
    seenNames.add(lowerName);

    const unixMode = (externalAttributes >>> 16) & 0xffff;
    const fileType = unixMode & 0o170000;
    if (fileType === 0o120000 ||
        (fileType !== 0 && fileType !== 0o100000 && fileType !== 0o040000)) {
      throw new Error("The Office document archive contains an unsupported filesystem entry.");
    }

    if (localHeaderOffset + 30 > centralOffset ||
        view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
      throw new Error("The Office document archive contains an invalid local file header.");
    }
    const localFlags = view.getUint16(localHeaderOffset + 6, true);
    const localMethod = view.getUint16(localHeaderOffset + 8, true);
    const localNameLength = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLength = view.getUint16(localHeaderOffset + 28, true);
    const localNameStart = localHeaderOffset + 30;
    const localDataStart = localNameStart + localNameLength + localExtraLength;
    const localName = decoder.decode(bytes.slice(localNameStart, localNameStart + localNameLength));
    if (localDataStart > centralOffset || localName !== name ||
        localFlags !== flags || localMethod !== method ||
        localDataStart + compressedSize > centralOffset) {
      throw new Error("The Office document archive local entry does not match its directory.");
    }
    names.push(name);
    offset = end;
  }
  if (offset !== centralEnd) throw new Error("The Office document archive directory size is inconsistent.");
  return names;
}

export async function validateDocumentFile(file) {
  const ext = safeExtension(file.name);
  const allowed = new Set(["pdf", "jpg", "jpeg", "png", "docx", "xlsx", "csv"]);
  if (!allowed.has(ext)) throw new Error("Unsupported document type: " + safeDriveText(file.name, 80));
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) throw new Error("Each document must be between 1 byte and 8 MB.");
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const starts = (...bytes) => bytes.every((byte, index) => head[index] === byte);
  const isZip = starts(0x50, 0x4b, 0x03, 0x04) || starts(0x50, 0x4b, 0x05, 0x06) || starts(0x50, 0x4b, 0x07, 0x08);
  const isPdf = new TextDecoder().decode(head.slice(0, 5)) === "%PDF-";
  const isJpeg = starts(0xff, 0xd8, 0xff);
  const isPng = starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  let mime = "";
  if (ext === "pdf" && isPdf) mime = "application/pdf";
  else if ((ext === "jpg" || ext === "jpeg") && isJpeg) mime = "image/jpeg";
  else if (ext === "png" && isPng) mime = "image/png";
  else if (ext === "docx" && isZip) {
    const entries = await zipEntryNames(file);
    const required = ["[Content_Types].xml", "_rels/.rels", "word/document.xml"];
    if (!required.every(name => entries.includes(name)) || entries.some(name => /(^|\/)vbaProject\.bin$/i.test(name))) {
      throw new Error("The DOCX file is not a valid, macro-free Word document.");
    }
    mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  else if (ext === "xlsx" && isZip) {
    const entries = await zipEntryNames(file);
    const required = ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml"];
    if (!required.every(name => entries.includes(name)) || entries.some(name => /(^|\/)vbaProject\.bin$/i.test(name))) {
      throw new Error("The XLSX file is not a valid, macro-free Excel workbook.");
    }
    mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  }
  else if (ext === "csv") {
    const sample = new Uint8Array(await file.slice(0, Math.min(file.size, 4096)).arrayBuffer());
    if (sample.some(byte => byte === 0)) throw new Error("The selected CSV file does not appear to be a text file.");
    mime = "text/csv";
  } else {
    throw new Error("The file content does not match its extension: " + safeDriveText(file.name, 80));
  }
  return mime;
}

async function uploadDriveBlob(accessToken, folderId, fileName, blob, mimeType) {
  const metadata = { name: fileName, mimeType, parents: [folderId] };
  const session = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + accessToken,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": mimeType,
      "X-Upload-Content-Length": String(blob.size)
    },
    body: JSON.stringify(metadata)
  });
  if (!session.ok) throw new Error("Google Drive could not start a secure file upload.");
  const location = session.headers.get("Location");
  if (!location) throw new Error("Google Drive did not return a resumable upload address.");
  const parsedLocation = new URL(location);
  if (parsedLocation.protocol !== "https:" || !parsedLocation.hostname.endsWith("googleapis.com")) {
    throw new Error("Google Drive returned an unexpected upload address.");
  }
  const uploaded = await fetch(parsedLocation.href, {
    method: "PUT",
    headers: { "Authorization": "Bearer " + accessToken, "Content-Type": mimeType },
    body: blob.stream()
  });
  const data = await uploaded.json().catch(() => ({}));
  if (!uploaded.ok || !data.id) throw new Error("Google Drive could not store one of the selected documents.");
  return data;
}

async function deleteDriveFile(accessToken, fileId) {
  try {
    await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(fileId), {
      method: "DELETE",
      headers: { "Authorization": "Bearer " + accessToken }
    });
  } catch (_) {}
}

async function handleDriveConnect(request, env) {
  if (!env.DRIVE_TOKEN_STORE || !env.GOOGLE_OAUTH_CLIENT_ID) {
    return htmlResponse("Google Drive setup is not ready", "The site administrator must finish the Google OAuth client setup before connecting the document-storage account.");
  }
  const stateBytes = crypto.getRandomValues(new Uint8Array(32));
  const state = base64UrlEncode(stateBytes);
  await env.DRIVE_TOKEN_STORE.put("oauth-state:" + state, JSON.stringify({ createdAt: Date.now() }), { expirationTtl: 600 });
  const params = new URLSearchParams({
    client_id: env.GOOGLE_OAUTH_CLIENT_ID,
    redirect_uri: DRIVE_REDIRECT_URI,
    response_type: "code",
    scope: DRIVE_SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "false",
    login_hint: expectedDriveOwner(env),
    state
  });
  return Response.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + params.toString(), 302);
}

async function handleDriveCallback(request, env) {
  const url = new URL(request.url);
  if (url.searchParams.has("error")) return htmlResponse("Google Drive connection not completed", "The Google authorisation was cancelled or denied. No documents were uploaded.");
  const state = url.searchParams.get("state") || "";
  const stateKey = "oauth-state:" + state;
  const stateRecord = state ? await env.DRIVE_TOKEN_STORE?.get(stateKey) : null;
  if (!stateRecord) return htmlResponse("Google Drive connection expired", "The authorisation link is missing, expired or has already been used. Start the connection again.");
  await env.DRIVE_TOKEN_STORE.delete(stateKey);
  const code = url.searchParams.get("code") || "";
  if (!code || !env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET) {
    return htmlResponse("Google Drive connection failed", "The Google OAuth client is not configured correctly.");
  }
  try {
    const tokens = await googleTokenRequest({
      code,
      client_id: env.GOOGLE_OAUTH_CLIENT_ID,
      client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
      redirect_uri: DRIVE_REDIRECT_URI,
      grant_type: "authorization_code"
    });
    const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { "Authorization": "Bearer " + tokens.access_token, "Accept": "application/json" }
    });
    const profile = await profileResponse.json().catch(() => ({}));
    if (!profileResponse.ok || String(profile.email || "").toLowerCase() !== expectedDriveOwner(env) || profile.email_verified !== true) {
      return htmlResponse("Wrong Google account", "Please connect using the approved document-storage account: " + expectedDriveOwner(env) + ". No documents were stored.");
    }
    let refreshToken = tokens.refresh_token;
    if (!refreshToken) {
      const existing = await env.DRIVE_TOKEN_STORE.get("google-token");
      if (existing) refreshToken = (await decryptDriveToken(env, existing)).refreshToken;
    }
    if (!refreshToken) return htmlResponse("Google authorisation needs one more step", "Google did not issue an offline refresh token. Remove this app from the Google Account third-party connections page and restart the connection.");
    const encrypted = await encryptDriveToken(env, { refreshToken, email: expectedDriveOwner(env), connectedAt: new Date().toISOString() });
    await env.DRIVE_TOKEN_STORE.put("google-token", encrypted);
    await ensureDriveRoot(env, tokens.access_token);
    return htmlResponse("Google Drive connected", "The private Ease Consultancy customer-document folder has been created in " + expectedDriveOwner(env) + ". New customer uploads will be stored there.", true);
  } catch (_) {
    return htmlResponse("Google Drive connection failed", "The server could not complete the Drive setup. Check the OAuth client, Drive API and Worker secrets, then retry.");
  }
}


const DOCUMENT_NOTIFICATION_RECIPIENT = "contect.easeconsultancy@gmail.com";
const DOCUMENT_NOTIFICATION_SENDER = "notifications@query.easeconsultancy.in";

function escapeNotificationHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

/**
 * Sends a minimal owner alert after the private Drive upload and Sheets row
 * have both been confirmed. Notification failures must never roll back a
 * successfully stored customer submission.
 */
export async function sendDocumentSubmissionNotification(env, details) {
  let reference = "unknown";
  try {
    reference = safeDriveText(details?.reference, 40) || "unknown";
    if (!env.EMAIL || typeof env.EMAIL.send !== "function") {
      console.error(JSON.stringify({
        event: "document_upload_notification_failed",
        reference,
        code: "email_binding_unavailable"
      }));
      return false;
    }

    const customerName = safeDriveText(details?.name, 140);
    const customerEmail = safeDriveText(details?.email, 180).toLowerCase();
    const service = safeDriveText(details?.service, 160);
    const submittedAtIst = safeDriveText(details?.submittedAtIst, 40);
    const uploadedFiles = Math.max(0, Math.min(MAX_FILES, Number(details?.uploadedFiles) || 0));
    const securityStatus = details?.securityStatus === "pending_malware_scan"
      ? "Pending manual malware scan — quarantined; do not process"
      : "No files attached";

    let folderLink = "";
    try {
      const parsed = new URL(String(details?.folderLink || ""));
      if (parsed.protocol === "https:" && parsed.hostname === "drive.google.com" &&
          /^\/drive\/folders\/[A-Za-z0-9_-]+\/?$/.test(parsed.pathname)) {
        folderLink = parsed.href;
      }
    } catch (_) {}

    const text = [
      "A new Ease Consultancy document submission has been received.",
      "",
      "Reference: " + reference,
      "Submitted at (IST): " + (submittedAtIst || "Not available"),
      "Customer: " + (customerName || "Not provided"),
      "Customer email: " + (customerEmail || "Not provided"),
      "Service: " + (service || "Not specified"),
      "Files uploaded: " + uploadedFiles,
      "Security status: " + securityStatus,
      folderLink ? "Private Drive folder: " + folderLink : "",
      "",
      "Uploaded documents are not attached to this email.",
      "Where files were submitted, they remain in private quarantine until an authorised manual malware scan is completed."
    ].filter(Boolean).join("\n");

    const html = [
      "<p>A new Ease Consultancy document submission has been received.</p>",
      "<dl>",
      "<dt><strong>Reference</strong></dt><dd>" + escapeNotificationHtml(reference) + "</dd>",
      "<dt><strong>Submitted at (IST)</strong></dt><dd>" + escapeNotificationHtml(submittedAtIst || "Not available") + "</dd>",
      "<dt><strong>Customer</strong></dt><dd>" + escapeNotificationHtml(customerName || "Not provided") + "</dd>",
      "<dt><strong>Customer email</strong></dt><dd>" + escapeNotificationHtml(customerEmail || "Not provided") + "</dd>",
      "<dt><strong>Service</strong></dt><dd>" + escapeNotificationHtml(service || "Not specified") + "</dd>",
      "<dt><strong>Files uploaded</strong></dt><dd>" + uploadedFiles + "</dd>",
      "<dt><strong>Security status</strong></dt><dd>" + escapeNotificationHtml(securityStatus) + "</dd>",
      "</dl>",
      folderLink ? '<p><a href="' + escapeNotificationHtml(folderLink) + '">Open private Drive folder</a></p>' : "",
      uploadedFiles > 0
        ? "<p>Uploaded documents are not attached to this email. Files remain in private quarantine until an authorised manual malware scan is completed.</p>"
        : "<p>No documents were attached to this enquiry.</p>"
    ].join("");

    const result = await env.EMAIL.send({
      from: { email: DOCUMENT_NOTIFICATION_SENDER, name: "Ease Consultancy - Document Alerts" },
      to: DOCUMENT_NOTIFICATION_RECIPIENT,
      subject: "New document submission | " + reference,
      text,
      html
    });

    if (!result?.messageId) {
      console.error(JSON.stringify({
        event: "document_upload_notification_failed",
        reference,
        code: "email_message_id_missing"
      }));
      return false;
    }

    console.log(JSON.stringify({
      event: "document_upload_notification_sent",
      reference,
      messageId: String(result.messageId).slice(0, 180)
    }));
    return true;
  } catch (error) {
    console.error(JSON.stringify({
      event: "document_upload_notification_failed",
      reference,
      code: String(error?.code || error?.name || "email_send_failed").slice(0, 80)
    }));
    return false;
  }
}

export async function handleDriveDocumentUpload(request, env, cors) {
  try {
    if (!env.DRIVE_TOKEN_STORE || !env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET || !env.DRIVE_TOKEN_ENCRYPTION_KEY) {
      return driveJson({ error: "Secure document storage is being configured. Please contact Ease Consultancy directly for now." }, 503, cors);
    }
    const boundedBody = limitedBodyResponse(request, MAX_TOTAL_BYTES + 256_000);
    let form;
    try {
      form = await boundedBody.formData();
    } catch (error) {
      if (error?.status) throw error;
      const invalid = new Error("The document submission could not be parsed.");
      invalid.status = 400;
      throw invalid;
    }
    if (!(await verifyDocumentTurnstile(form.get("cf-turnstile-response"), request, env))) {
      return driveJson({ error: "Please complete the security check and try again." }, 403, cors);
    }
    const name = safeDriveText(form.get("full_name"), 140);
    const email = safeDriveText(form.get("email"), 180).toLowerCase();
    const phone = safeDriveText(form.get("phone"), 40);
    const service = safeDriveText(form.get("service_interest"), 160);
    const message = safeDriveText(form.get("message"), 1600);
    const consent = form.get("document_sharing_consent");
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone || !service || !consent) {
      return driveJson({ error: "Please complete your name, valid email, mobile number, service and document-sharing consent." }, 400, cors);
    }
    const files = form.getAll("documents").filter(value =>
      value && typeof value.size === "number" && value.size > 0 &&
      typeof value.slice === "function"
    );
    if (files.length > MAX_FILES) return driveJson({ error: "Please select no more than 8 files." }, 400, cors);
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (files.some(file => file.size > MAX_FILE_BYTES) || totalBytes > MAX_TOTAL_BYTES) {
      return driveJson({ error: "Each file must be 8 MB or smaller and all files together must be 20 MB or smaller." }, 413, cors);
    }
    const validated = [];
    for (const file of files) {
      const mime = await validateDocumentFile(file);
      const original = safeDriveText(file.name, 160).replace(/[\\/]/g, "_") || "document";
      validated.push({ file, mime, original });
    }

    const accessToken = await driveAccessToken(env);
    const rootId = await ensureDriveRoot(env, accessToken);
    const uploadParentId = files.length
      ? await ensureDriveQuarantineFolder(env, accessToken, rootId)
      : rootId;
    if (files.length) await ensureDriveClearedFolder(env, accessToken, rootId);
    const trackingSheetId = await ensureCustomerTrackingSheet(env, accessToken, rootId);
    const sourcePage = safeDriveText(form.get("source_page"), 120);
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
    const randomPart = base64UrlEncode(crypto.getRandomValues(new Uint8Array(6))).slice(0, 8).toUpperCase();
    const reference = "EC-" + datePart + "-" + randomPart;
    const serviceSlug = service.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "general-enquiry";
    const folder = await driveApi(accessToken, "/files?fields=id,name,mimeType", {
      method: "POST",
      body: { name: reference + " - " + serviceSlug, mimeType: "application/vnd.google-apps.folder", parents: [uploadParentId] }
    });
    if (!folder.id) throw new Error("Google Drive could not create a submission folder.");

    const uploadedIds = [];
    try {
      const uploadedFiles = [];
      const nameCounts = new Map();
      for (const item of validated) {
        const count = (nameCounts.get(item.original.toLowerCase()) || 0) + 1;
        nameCounts.set(item.original.toLowerCase(), count);
        const dot = item.original.lastIndexOf(".");
        const namePart = count > 1 && dot > 0 ? item.original.slice(0, dot) + " (" + count + ")" + item.original.slice(dot) : count > 1 ? item.original + " (" + count + ")" : item.original;
        const result = await uploadDriveBlob(accessToken, folder.id, namePart, item.file, item.mime);
        uploadedIds.push(result.id);
        uploadedFiles.push({ name: namePart, size: item.file.size, mimeType: item.mime, driveFileId: result.id });
      }
      const manifest = {
        reference,
        submittedAt: now.toISOString(),
        service,
        sourcePage,
        customer: { name, email, phone },
        message,
        files: uploadedFiles,
        storage: (files.length
          ? "Private Google Drive quarantine folder pending manual malware scan; owned by "
          : "Private Google Drive folder owned by ") + expectedDriveOwner(env),
        securityStatus: files.length ? "pending_malware_scan" : "no_files_submitted"
      };
      const manifestBlob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
      const manifestResult = await uploadDriveBlob(accessToken, folder.id, "submission-details.json", manifestBlob, "application/json");
      uploadedIds.push(manifestResult.id);

      const submittedAtIst = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).format(now);
      const documentLinks = uploadedFiles.map(file =>
        "https://drive.google.com/file/d/" + encodeURIComponent(file.driveFileId) + "/view"
      );
      while (documentLinks.length < 8) documentLinks.push("");
      const folderLink = "https://drive.google.com/drive/folders/" + encodeURIComponent(folder.id);
      const trackingRow = [
        submittedAtIst,
        reference,
        name,
        email,
        phone,
        service,
        message,
        sourcePage,
        String(uploadedFiles.length),
        uploadedFiles.map(file => file.name).join("; "),
        ...documentLinks,
        folderLink,
        (totalBytes / (1024 * 1024)).toFixed(2),
        files.length
          ? "Pending malware scan — quarantined; do not process"
          : "Received — no files attached",
        "Received",
        ""
      ];
      await appendCustomerTrackingRow(accessToken, trackingSheetId, trackingRow);

      // Best-effort owner notification: email failure does not undo the accepted
      // private Drive upload or the already-appended customer register row.
      await sendDocumentSubmissionNotification(env, {
        reference,
        name,
        email,
        service,
        submittedAtIst,
        uploadedFiles: uploadedFiles.length,
        securityStatus: files.length ? "pending_malware_scan" : "no_files_submitted",
        folderLink
      });

      return driveJson({
        ok: true,
        reference,
        uploadedFiles: uploadedFiles.length,
        securityStatus: files.length ? "pending_malware_scan" : "no_files_submitted",
        message: files.length
          ? "Your documents have been received in private storage and are pending security screening. Keep this reference: " + reference + ". Our team will contact you after review."
          : "Your enquiry has been received. Keep this reference: " + reference + ". Our team will contact you."
      }, 200, cors);
    } catch (error) {
      for (const id of uploadedIds) await deleteDriveFile(accessToken, id);
      await deleteDriveFile(accessToken, folder.id);
      throw error;
    }
  } catch (error) {
    const status = error.status === 413 ? 413 : error.status === 400 ? 400 : error.status === 503 ? 503 : 502;
    const failureCode = String(error.code || (
      status === 413 ? "submission_too_large" :
      status === 400 ? "submission_validation_failed" :
      status === 503 ? "customer_register_unavailable" :
      "drive_upload_failed"
    ));
    console.error(JSON.stringify({
      event: "document_upload_failed",
      httpStatus: status,
      code: failureCode,
      providerStatus: String(error?.providerStatus || "").slice(0, 80),
      providerReasons: Array.isArray(error?.providerReasons) ? error.providerReasons.slice(0, 3) : [],
      operation: String(error?.operation || "").slice(0, 100)
    }));
    return driveJson({
      error: error.publicMessage || (status === 413 ? "The submission is larger than the 20 MB total limit." :
        status === 400 ? safeDriveText(error.message, 220) :
        error.message === "Google Drive has not been connected by the document-storage owner." ? error.message :
        error.message === "Google Drive connection is not configured yet." ? "Google Drive connection is being configured. Please try again after setup." :
        "We could not complete the Google Drive upload. Your documents were not confirmed as saved; please retry or contact us.")
    }, status, cors);
  }
}

export async function handleDriveOAuthRoute(request, env) {
  const url = new URL(request.url);
  if (url.pathname === "/api/drive/connect" && request.method === "GET") return handleDriveConnect(request, env);
  if (url.pathname === "/api/drive/oauth/callback" && request.method === "GET") return handleDriveCallback(request, env);
  return null;
}
