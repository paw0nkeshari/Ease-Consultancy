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
