Ease Consultancy — historical 8-second Gemini + Self AI fallback release note

STATUS
This file records the original hybrid AI rollout. It is not a current deployment package and should not be copied over the live repository files. The production source of truth is the current GitHub main branch.

CURRENT SOURCE LOCATIONS
- Browser assistant: ease-ai-assistant.js
- Browser configuration: ease-ai-config.js (preserves the 8,000 ms Gemini timeout)
- AI knowledge and response mappings: ease-ai-knowledge.js
- Canonical QA knowledge: ease-ai-knowledge.json
- Multilingual question mappings: ease-ai-question-library.csv
- Cloudflare Worker source: ease-ai-worker/index.js
- Current deployment and security notes: AI-SETUP-GUIDE.md and SITE-MAINTENANCE-NOTES.md

EXPECTED BEHAVIOUR
- Gemini is attempted first.
- If a valid Gemini answer arrives within 8 seconds, it is displayed.
- If the request times out, fails, returns a non-2xx response, or returns an empty answer, the browser uses the local retrieval-based Self AI knowledge index.
- Only one final assistant message is shown; the timed-out request is aborted.
- If the website knowledge index has no good match, the assistant points the visitor to Contact Us instead of inventing an answer.

SECURITY
- No Gemini API key belongs in browser JavaScript or GitHub.
- Keep GEMINI_API_KEY only as a Cloudflare Worker secret.
- The current Worker includes an exact origin allowlist, streamed 18 KB body limit, JSON content-type validation, regional rate limiting and input truncation.
- The fallback is retrieval-based, not a generative model.
- Existing /api/updates behaviour remains dependent on the Worker. The 8-second fallback applies to chat questions.
