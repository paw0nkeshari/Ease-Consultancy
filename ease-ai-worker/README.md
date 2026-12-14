# Ease Consultancy AI Worker

Source for the production Cloudflare Worker `ease-consultancy-ai`.

## Runtime configuration

- `AI`: Cloudflare Workers AI binding. Primary model is `@cf/zai-org/glm-4.7-flash`.
- `AI_SEARCH`: Cloudflare AI Search namespace binding to `default`, containing the `ease-ai-public-v1` public website corpus.
- `ALLOWED_ORIGINS`: exact public HTTPS origin allowlist.
- `RATE_LIMITER`: Cloudflare native rate-limit binding (12 requests per 60 seconds per client IP).
- `DRIVE_TOKEN_STORE`: existing KV namespace for encrypted Google Drive OAuth tokens.
- Google Drive OAuth and AES-GCM encryption credentials remain Cloudflare Worker secrets.

The normal chat path is Cloudflare-only. There is no Gemini provider fallback, and no paid external text-generation API is called. A legacy `GEMINI_API_KEY` secret, if retained in the Cloudflare account, is not read by this source.

## Security controls

- Exact origin CORS allowlist and restrictive response security headers.
- POST-only chat/update API; public health endpoint.
- JSON content-type validation.
- Streaming request-body cap of 18,000 bytes for AI chat/update requests.
- Streaming request-body cap of 20 MB plus 256 KB multipart overhead for document uploads, enforced before multipart parsing.
- Message, history and knowledge truncation before inference.
- Native rate-limit binding; regional counters are not a global quota.
- No API provider key is exposed to the browser.
- Private Google Drive uploads and OAuth token encryption are preserved.

## Deploying

Use Cloudflare's Worker version upload and deployment APIs or the repository's established Wrangler flow. Preserve all existing bindings, settings, usage model, observability configuration, the production `workers.dev` hostname and disabled preview URLs.

The new version must include both `AI` and `AI_SEARCH` bindings and must preserve `ALLOWED_ORIGINS`, `RATE_LIMITER`, `DRIVE_TOKEN_STORE`, and all Google Drive secret bindings. Never upload a reduced binding list that would remove Drive functionality or security controls.

## Knowledge retrieval

The Worker uses `AI_SEARCH` to retrieve approved public Ease Consultancy pages from `ease-ai-public-v1` using hybrid vector + keyword search. Retrieved chunks are untrusted reference data. Source links must resolve to HTTPS pages on `easeconsultancy.in` or `www.easeconsultancy.in`. The retrieved knowledge is sent to the Cloudflare Workers AI model as context.

## Cost and limits

Workers AI has a 10,000-Neuron daily free allocation on the Workers Free plan. Usage above the free allocation fails on Free rather than silently becoming paid usage. Consult current Cloudflare model pricing, model eligibility and limits before increasing usage. The assistant preserves its local website-knowledge fallback for model failures or exhausted quota.

## Private Google Drive document storage

The document-storage module is `drive-storage.js`.

- The app creates private submission folders under the owner's Drive account.
- It requests only the `openid`, `email` and `drive.file` scopes.
- Files are not created with public or link-sharing permissions.
- Google OAuth refresh tokens are encrypted using AES-256-GCM before storage in `DRIVE_TOKEN_STORE`.
- The Worker keeps OAuth credentials and the encryption key server-side.

The upload endpoint accepts up to 8 files, 8 MB each and 20 MB combined file content. It validates supported file extensions and signatures and uses resumable Drive uploads.
