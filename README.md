# Ease Consultancy — production website

Production website: https://easeconsultancy.in

Ease Consultancy provides accounting, taxation, audit, compliance, financial and business advisory services. This repository contains the live static website and its supporting scripts, content indexes, deployment checks and Cloudflare Worker source.

## Production architecture

- Static HTML, CSS and JavaScript pages are served from the repository root.
- GitHub Actions validates the site and publishes the production site.
- Shared navigation search uses `heading-search-index.js` and `ease-nav-search.js`.
- The website supports three visual themes: light, dark and midnight.
- Ordinary contact, feedback, career-interest and consultation forms use the configured Formspree endpoint. The document-intake form is a separate multipart flow through the Cloudflare Worker to private Google Drive storage. Do not change Formspree or document-storage routes without an approved migration and separate delivery tests.
- The AI assistant calls the Cloudflare Worker `ease-consultancy-ai` first and falls back to the local retrieval-based Self AI knowledge index after the configured 8-second Gemini timeout.
- The Gemini API key is stored only as the Cloudflare Worker secret `GEMINI_API_KEY`; never commit it.
- The Worker source is version-controlled at `ease-ai-worker/index.js`.

## Important production assets

- `ease-ai-assistant.js` — browser assistant and local retrieval fallback.
- `ease-ai-knowledge.js` — browser-loaded AI knowledge and response-pattern data.
- `ease-ai-knowledge.json` — canonical knowledge data used by QA.
- `ease-ai-question-library.csv` — multilingual question-to-page mappings used by QA.
- `heading-search-index.js` — compact heading index and page-title dictionary.
- `ease-nav-search.js` — shared navigation search behaviour.
- `ease-ai-worker/index.js` — Cloudflare Worker source; secret values are not stored here.
- `sitemap.xml` — public page inventory used by SEO and automated audits.

## Current quality and security checks

GitHub Actions includes:
- Static JavaScript syntax, security regression checks for the document-upload stream cap, and AI knowledge consistency checks.
- SEO, sitemap, internal-link, form and public-build checks.
- Chromium smoke tests at desktop, tablet and mobile viewports.
- Responsive spacing/layout audit across sitemap pages.
- WCAG 2.2 AA axe-core checks across sitemap pages, with light/dark/midnight coverage on key routes.
- Live production smoke checks for website pages, Worker health, API origin/method/content-type/body-size guards and focused Gemini behaviour.
- CodeQL analysis.

Manual NVDA/screen-reader checks and Formspree inbox-receipt confirmation remain separate release checks; automated acceptance responses are not proof of inbox delivery.

## Maintenance and release

1. Read `SITE-MAINTENANCE-NOTES.md` and `SECURITY.md` before production changes.
2. Preserve existing page filenames, internal links, all three themes and the Services-page comments.
3. Do not expose API keys, tokens, customer records or private data.
4. Run the repository QA workflows and inspect their results before calling a release complete.
5. For Worker updates, preserve `GEMINI_API_KEY`, `ALLOWED_ORIGINS`, `RATE_LIMITER`, Standard usage model and observability settings.
6. Verify real form acceptance and inbox receipt using a clearly labelled test, not a customer enquiry.
7. Keep original image assets until optimised replacements have been visually compared and regression-tested.

## Disclaimers

Website and AI content is general information, not a substitute for checking current legislation, official notifications or professional advice for an individual case. AI-generated answers must not be presented as guaranteed tax, legal, audit, loan or regulatory outcomes.
