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
- JSON content-type validation.
- Streaming request-body cap of 18,000 bytes, including requests without a Content-Length header.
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
- Maximum 8 files, 8 MB each, 20 MB total.
- Accepted formats: PDF, JPG/JPEG, PNG, DOC, DOCX, XLS, XLSX and CSV.
- Checks filename extension and file signatures for supported binary types before upload.
- Uses Google Drive resumable uploads. If a file upload or submission manifest fails, already-created submission files and the submission folder are deleted.
- Does not grant sharing permissions.
- The website's browser-side file checks are supplementary only.
- No antivirus / malware scanning is currently performed. Do not describe the upload as malware-scanned or recommend uploading executable files.

### Release gate
The Worker module and KV binding are deployed, but the public website form must not be switched to Drive until the Google OAuth Client ID and secret have been configured, owner authorisation is completed, and a harmless sample PDF is successfully uploaded and verified in the owner account. Keep the currently working intake destination until this gate passes.
