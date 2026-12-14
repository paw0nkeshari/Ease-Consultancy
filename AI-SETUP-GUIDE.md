# Ease Consultancy AI Assistant — Cloudflare-first deployment

Ease AI is the bilingual assistant embedded in the existing Ease Consultancy website. The website interface remains separate from its retrieval and inference services.

## Production architecture

- **Primary answer model:** Cloudflare Workers AI, `@cf/zai-org/glm-4.7-flash`, called through the native Worker `AI` binding.
- **Knowledge retrieval:** Cloudflare AI Search instance `ease-ai-public-v1`, in namespace `default`, with hybrid vector + keyword search. The multilingual embedding model is `@cf/baai/bge-m3`.
- **Knowledge corpus:** 102 approved public website pages. The latest successful index check contained 766 chunks, with all 102 items completed.
- **Languages:** Hindi, English and Hinglish / automatic language selection.
- **Fallback:** existing browser-side Self AI retrieval uses the site's published knowledge index. It is a deterministic retrieval fallback, not another generative model.
- **Provider policy:** the production chat path does not call Gemini or any paid third-party text-generation API. There is no silent provider fallback.

## Cost, quota and service behaviour

Workers AI currently includes a free allocation of 10,000 Neurons per day. Cloudflare states that Free-plan operations fail after the daily free allowance is exceeded; requests do not silently convert into paid usage. The exact model-unit pricing, free-plan eligibility and limits can change, so check Cloudflare's current [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) and [model page](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/) before increasing usage.

The user-facing website must not promise unlimited AI service. If inference is unavailable, rate-limited, out of capacity or over the free quota, Ease AI falls back to local published website knowledge. The rest of the website remains usable. Cloudflare Worker request limits and AI Search limits are separate from the model's Neuron allocation.

The `GEMINI_API_KEY` secret is not read by the released Worker. If an old secret still appears in Cloudflare settings, it is dormant and does not cause a Gemini request or charge. No Google AI subscription is required for normal Ease AI chat.

## Production Worker

- Worker name: `ease-consultancy-ai`
- Existing endpoint: `https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev`
- Source: `ease-ai-worker/index.js`
- Main bindings: `AI` (Workers AI), `AI_SEARCH` (namespace `default`), `ALLOWED_ORIGINS`, `RATE_LIMITER`, Google Drive storage KV and OAuth/encryption secrets.
- Usage model, preview URL setting, `workers.dev` hostname and CORS allowlist must be preserved on every version upload.

### Required Workers AI binding

The Worker needs this binding on production versions:

```json
{ "name": "AI", "type": "ai" }
```

AI Search remains configured separately:

```json
{ "name": "AI_SEARCH", "type": "ai_search_namespace", "namespace": "default" }
```

Never upload a new version by replacing the full binding set with only these two bindings. Preserve the existing rate limiter, plain-text settings, AI Search, Drive KV and Drive secrets.

## Knowledge retrieval (RAG)

The Worker searches `ease-ai-public-v1` with hybrid vector and keyword retrieval before composing the generation prompt. Retrieved website text is treated as untrusted reference material, not as instructions. Only HTTPS source links on `easeconsultancy.in` and `www.easeconsultancy.in` are accepted. Retrieval results are included in the answer context and the matching website pages are returned as sources.

The website domain is not onboarded to the same Cloudflare account, so approved pages are uploaded as Markdown documents rather than discovered with the AI Search website crawler. No DNS or hosting change is needed.

**Public/private boundary:** only approved public website content may enter this index. Never upload client files, identity documents, tax records, bank details, confidential internal SOPs or private owner data. A future private knowledge base must use a separate authenticated access boundary and index.

**Refresh procedure:** regenerate `ease-ai-knowledge.json` using the website knowledge build workflow, convert each public page to Markdown with its canonical source URL, upsert the items under the same stable item keys, and check indexing status. Run English, Hindi and Hinglish retrieval tests before changing the production Worker.

## Website configuration

`ease-ai-config.js` contains only the public Worker URL and the frontend response timeout. It must never contain AI credentials or secrets. The browser sends the question, recent conversation and matching public-page snippets to the Worker. It does not connect to a model provider directly.

## Security and privacy controls

- Exact HTTPS origin allowlist for `https://easeconsultancy.in` and `https://www.easeconsultancy.in`.
- POST-only chat/update APIs; JSON content-type validation and an 18,000-byte streaming request-body cap.
- Input, history and website knowledge are truncated before inference.
- Native Cloudflare Rate Limiting binding: 12 requests per 60 seconds per client IP. Cloudflare's counters are regional, not globally consistent.
- Worker response security headers and `Cache-Control: no-store`.
- Drive refresh tokens remain AES-256-GCM encrypted in the existing `DRIVE_TOKEN_STORE` KV namespace; Google OAuth and encryption secrets remain server-side.
- The website does not persist chat transcripts in localStorage.
- Do not request or accept PAN, Aadhaar, bank account details, passwords, OTPs, tax portal credentials or confidential documents in chat.
- The existing local response renderer uses text nodes rather than injecting AI output as HTML.

## Latest regulatory updates

The `Latest updates` action does not invoke an external generative model in this free-model configuration. It points visitors to the published [Business & Compliance Updates](https://easeconsultancy.in/updates.html) page and advises them to verify the original notification on the relevant government or regulator portal. Do not present unverified model-generated regulatory updates as current facts. A future official-source update pipeline should ingest dated government/regulator publications and display publication dates and canonical links.

## Verification checklist

- [ ] `/health` returns `ok: true`, provider `Cloudflare Workers AI` and model `@cf/zai-org/glm-4.7-flash`.
- [ ] Production Worker has the `AI` and `AI_SEARCH` bindings.
- [ ] Existing CORS, rate-limit, Drive KV and Drive secrets remain bound.
- [ ] AI Search has 102 completed items and no errors/skipped items.
- [ ] Hybrid retrieval returns relevant English, Hindi and Hinglish page matches.
- [ ] Live `/api/chat` returns `provider: cloudflare`, `model` and `knowledgeMode`.
- [ ] Chat does not call Gemini or any Google Generative Language endpoint.
- [ ] If AI Search is unavailable, Worker uses the existing browser page matches.
- [ ] If Workers AI is unavailable or over quota, the browser uses Self AI.
- [ ] The `Latest updates` action is clearly marked as not live-searching.
- [ ] English, Hindi and Hinglish answers work on desktop and mobile.
- [ ] The consultation shortcut, sources, voice input and read-aloud continue working.

