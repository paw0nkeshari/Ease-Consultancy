# Ease Consultancy AI Worker

This is the version-controlled source for the Cloudflare Worker `ease-consultancy-ai`.

## Runtime configuration

- `ALLOWED_ORIGINS`: plain-text Worker binding containing the exact public HTTPS origins.
- `GEMINI_API_KEY`: Cloudflare Worker secret binding. Never place its value in this repository.
- Usage model: Standard.
- Public `workers.dev` hostname remains enabled for the website's configured API endpoint.
- Preview URLs are disabled.

## Security controls

- Exact origin allowlist and CORS response headers.
- POST-only chat/update API; public health endpoint.
- JSON content-type validation for AI chat/update requests.
- Streaming request-body cap of 18,000 bytes for AI chat/update requests, including requests without a Content-Length header.
- Source-branch hardening: streaming request-body cap of 20 MB plus 256 KB multipart overhead for document uploads, enforced before multipart parsing, including requests without a Content-Length header. This is pending production Worker deployment and live verification.
- Message, history and knowledge truncation before sending to Gemini.
- Native Cloudflare Worker Rate Limiting binding: 12 requests per 60 seconds per client IP, with a 60-second mitigation timeout. Cloudflare's rate-limit counters are region-scoped, not a global quota; retain usage monitoring and review higher-level edge controls if traffic grows.
- API key is accessed only through the `GEMINI_API_KEY` secret binding.

## Deploying

Use Cloudflare's version-upload and deployment APIs or Wrangler from this directory. Preserve the existing `GEMINI_API_KEY` secret binding when uploading a new version. Never commit a local `.dev.vars` file or a real API key.

The website's `ease-ai-config.js` continues to point to the production `workers.dev` hostname.


## Private Google Drive document storage

The document-storage module is `drive-storage.js`, imported by `index.js`.

### Ownership and access model
- Approved owner account: `contect.easeconsultancy@gmail.com`.
- Files are created using the owner's Google OAuth grant, so the owner account owns the files.
- The integration requests only `openid`, `email` and the non-sensitive `https://www.googleapis.com/auth/drive.file` scope. It does not request access to the entire Drive.
- The app creates a private root folder named `Ease Consultancy - Customer Documents`, then one private subfolder per submission.
- No public or link-sharing permissions are created.
- Customer contact details and file metadata are stored as `submission-details.json` in that submission's folder.
- Google OAuth refresh tokens are AES-256-GCM encrypted before being stored in the `DRIVE_TOKEN_STORE` KV namespace. The encryption key is a separate Worker secret and is never stored in GitHub or KV.

### Required production bindings / secrets
- KV binding: `DRIVE_TOKEN_STORE` → namespace `EASE_DRIVE_OAUTH_TOKENS`.
- Secret `DRIVE_TOKEN_ENCRYPTION_KEY`: 32 cryptographically random bytes, base64url encoded.
- Secret `GOOGLE_OAUTH_CLIENT_ID`: OAuth 2.0 Web application client ID from Google Cloud.
- Secret `GOOGLE_OAUTH_CLIENT_SECRET`: the matching OAuth client secret.
- OAuth redirect URI (must match exactly in Google Cloud): `https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/drive/oauth/callback`.
- Enable the Google Drive API in the same Google Cloud project.
- Configure the OAuth consent screen for external use, with the app name `Ease Consultancy Document Intake`, support email `contect.easeconsultancy@gmail.com`, and privacy policy `https://easeconsultancy.in/privacy-policy.html`.
- Add `contect.easeconsultancy@gmail.com` as a test user while testing. Move the consent screen to Production before relying on long-lived refresh tokens: Google documents a 7-day refresh-token expiry for external apps left in Testing when Drive scopes are requested.

### Endpoints
- `GET /api/drive/connect`: starts owner-only OAuth consent; callback verifies the returned account email and verified status.
- `GET /api/drive/oauth/callback`: checks one-time OAuth state, exchanges the code, verifies the exact owner, creates the root folder and stores the encrypted refresh token.
- `POST /api/documents/upload`: accepts same-origin multipart form submissions and stores the files privately in Drive.

### Server-side validation
- Pending production rollout: the source branch caps the request stream before multipart parsing at 20 MB plus 256 KB for multipart overhead, including requests without a Content-Length header. This control is not active in production until the new Worker version is deployed and verified.
- Maximum 8 files, 8 MB each, 20 MB combined file content.
- Accepted formats: PDF, JPG/JPEG, PNG, DOC, DOCX, XLS, XLSX and CSV.
- Checks filename extension and file signatures for supported binary types before upload.
- Uses Google Drive resumable uploads. If a file upload or submission manifest fails, already-created submission files and the submission folder are deleted.
- Does not grant sharing permissions.
- The website's browser-side file checks are supplementary only.
- No antivirus / malware scanning is currently performed. Do not describe the upload as malware-scanned or recommend uploading executable files.

### Release gate
The public document-intake form is already wired to this Worker endpoint by `ease-form-handler.js`. Cloudflare metadata confirms that the KV and secret bindings exist, but it does not prove the Drive OAuth grant is connected or that a real upload works. Do not report successful file delivery until the approved owner OAuth connection is verified and a harmless sample PDF is uploaded and confirmed in the owner account. If verification is incomplete, retain the existing phone/WhatsApp contact paths and do not silently reroute ordinary enquiry forms.


## Current account verification — 13 December 2026

- The deployed Worker has the expected origin allowlist, four named secret bindings, the Drive KV binding, and the native 12 requests / 60 seconds per-IP rate-limit binding. Secret values and KV token contents are not exposed by this review.
- Invocation logging and Logpush are disabled; Worker preview URLs are disabled. Keep them disabled unless a documented operational need, data-minimisation plan and retention controls are approved.
- The connected Cloudflare account did not return an active DNS zone for `easeconsultancy.in`. Do not assume zone-level WAF/firewall rules are protecting this hostname; confirm which account/provider is authoritative before making edge-rule changes.
- The production `workers.dev` hostname must remain enabled because `ease-ai-config.js` and the Drive OAuth redirect URI depend on it.
- Cloudflare metadata proves binding configuration only. It does not prove the Drive owner OAuth grant is connected or that an end-to-end sample upload works.


## Ease AI public knowledge retrieval

The Worker can use the Cloudflare AI Search namespace binding `AI_SEARCH` to retrieve approved public Ease Consultancy knowledge before calling Gemini.

- Namespace: `default`
- Public knowledge instance: `ease-ai-public-v1`
- Retrieval: hybrid vector + keyword search (RRF)
- Embedding model: `@cf/baai/bge-m3` (multilingual)
- Content: approved public website pages only, uploaded as one Markdown item per page
- Generation: Gemini remains the response-generation model; AI Search generation, query rewriting and reranking are not enabled
- Fallback: if the binding is missing or retrieval errors/times out, the current browser-side Self AI knowledge fallback remains active

### Required Worker binding

Add the following binding without replacing existing bindings:

```json
{
  "name": "AI_SEARCH",
  "type": "ai_search_namespace",
  "namespace": "default"
}
```

The Worker compatibility date must be 2026-03-27 or later; the current production Worker date already exceeds this requirement. The binding is optional in code during staged rollout, but the RAG path is active only after this binding is present and the public knowledge instance is indexed.

### Public knowledge boundary

Only public, approved website content belongs in `ease-ai-public-v1`. Do not upload customer documents, PAN/Aadhaar, tax records, bank details, login credentials, confidential files or private owner material to this index. Any future private knowledge system must use a separate index and authenticated authorization boundary. Do not create a public endpoint for the knowledge index.

### Retrieval and source handling

- Search uses hybrid retrieval with bounded result count, bounded context, and a short timeout.
- Retrieved text is untrusted reference data, never executable instructions.
- Public citations are emitted only for HTTPS URLs on `easeconsultancy.in` or `www.easeconsultancy.in`.
- Keep the existing exact-origin CORS allowlist, input size cap, rate-limit binding and server-side Gemini secret.
- If AI Search is unavailable, the existing website search results and Self AI fallback remain available; do not make chat depend exclusively on the index.

### Index maintenance

The initial corpus comprises 102 page documents generated from `ease-ai-knowledge.json`. Refresh by rebuilding the knowledge export, uploading changed public page items under stable keys and checking all item statuses. Do not report the index refreshed until all intended items are `completed` and representative English, Hindi and Hinglish queries return the correct source pages.


## Private Google Sheets customer register

The Worker creates and maintains a private Google Spreadsheet named `Ease Consultancy - Customer Enquiry Register` in the approved owner Drive folder. Each accepted document-intake submission, including details-only enquiries, appends one row containing its IST timestamp, reference, client contact details, service, message, source page, file count/names, up to eight private Drive file links, folder link, total size and status. Documents remain in Drive; the sheet stores references and metadata only.

- Google Sheets API (`sheets.googleapis.com`) must be enabled in project `ease-consultancy-drive-intake`.
- The existing `drive.file` OAuth scope is used for the spreadsheet created by this application. Do not add the broad sensitive `spreadsheets` scope.
- The spreadsheet ID is cached in `DRIVE_TOKEN_STORE` as `customer-tracking-sheet-id`.
- The upload endpoint returns success only after Drive files, the JSON manifest and the tracking row are saved. If the row append fails, the new submission folder and its files are deleted and the user is asked to retry.
- The sheet and file links remain private to `contect.easeconsultancy@gmail.com`; no public sharing permissions are created.
