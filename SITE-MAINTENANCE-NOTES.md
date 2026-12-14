# Ease Consultancy — maintenance and release notes

Last reviewed: 14 December 2026

## Current architecture
- Static HTML, CSS and JavaScript website deployed at the site root.
- Shared navigation, three-theme controller, heading search, contact shortcuts, and enquiry/feedback flows.
- AI assistant uses Cloudflare Worker `ease-consultancy-ai`; the browser receives the Worker URL, not the Gemini key.
- AI knowledge assets include `ease-ai-knowledge.js`, `ease-ai-knowledge.json`, and `ease-ai-question-library.csv`. Do not delete or replace these until runtime references and fallback behaviour have been mapped and regression-tested.
- Homepage search loads `heading-search-index.js` beside the root HTML files.

## Protected behaviour and change controls
- Preserve the three existing themes and the user's existing Services-page comments.
- Preserve the agreed 8-second Gemini-to-local-knowledge fallback.
- Preserve existing Formspree endpoint configuration unless a deliberate migration is approved.
- Preserve original page filenames, root-level URL paths, internal links, and the existing static-host deployment model.
- Do not introduce paid services or paid quotas without explicit approval.

## Form handling
The current public-site code references Formspree endpoint `https://formspree.io/f/mdenravb` for contact-related forms, feedback, career-interest and consultation submissions. This is configuration evidence only; it does not prove that Formspree accepted or delivered a message.

Before release, perform one agreed, clearly labelled test submission using a controlled test identity and non-sensitive content. Confirm the successful HTTP response and receipt in the destination inbox/Formspree submissions. Do not submit a real customer's personal or financial information as a test. Record the date, form type, response status and receipt confirmation without recording secrets or unnecessary personal data.

## Cloudflare Worker security checklist
Worker: `ease-consultancy-ai`

Last account inspection: 12 December 2026.
- Worker is deployed and uses the Standard usage model. Its current source is now version-controlled at `ease-ai-worker/index.js`.
- `GEMINI_API_KEY` is configured as a `secret_text` binding. Its value is not readable through the inspected account metadata and must never be copied into source control.
- `ALLOWED_ORIGINS` is a plain-text binding containing the apex and www HTTPS site origins.
- Read-only account verification on 13 December 2026: Worker invocation logs are disabled, Logpush is false, and the script-settings response has no enabled observability configuration. Worker previews are disabled. No request-body logging or logging change was introduced. Recheck log retention and sensitive-field redaction before enabling any production observability.
- The account API did not expose an explicit per-Worker user limit or custom CPU/subrequest overrides in the inspected settings. Confirm actual plan quotas, CPU/request limits and billing/usage in the Cloudflare dashboard before changing traffic assumptions.
- The production `workers.dev` endpoint remains enabled because the website's `ease-ai-config.js` uses it. Worker preview URLs have been disabled.
- The deployed AI chat/update endpoints enforce JSON content type and a streaming 18,000-byte request-body cap, including requests without `Content-Length`. The document-intake Worker upload cap (20 MB plus 256 KB multipart overhead) is deployed in production as of 13 December 2026; Cloudflare script metadata and deployed module source match commit `c91e8f05e3c0857abad21531ab9f4f63ba0122b8`. The separate live multipart-boundary regression and harmless sample-file receipt remain unverified.
- The Worker uses a native Cloudflare Rate Limiting binding at 12 calls per 60 seconds, keyed by `CF-Connecting-IP`. This is a regional, approximate limit: Cloudflare documents that rate-limit counters are evaluated per Cloudflare location and can exceed the configured threshold. Do not describe it as a strict, globally shared quota or rely on it as the only spend-control. The in-memory Map fallback applies only when the native binding is absent in local development. No active DNS zone for `easeconsultancy.in` was returned by the inspected Cloudflare account, so zone-level WAF/rate-limit rules were not changed. The 13 December check again returned no active zone for the production domain; no zone firewall, WAF, DNS or route changes were made.
- Rotate the Gemini key if exposure is suspected; update it through Cloudflare secret management, never a source file.

## AI knowledge and search-index maintenance
- Measure transfer size and parse/initialisation cost of the knowledge JS, JSON and question-library CSV before optimisation.
- Determine which assets are actually loaded at startup and which are redundant. Preserve answer coverage, Hindi/English behaviour, source attribution and the 8-second fallback.
- Prefer a generated, versioned compact index and lazy-loaded topic chunks over shipping the entire corpus on every page, if the current runtime can be safely adapted.
- Add automated checks for duplicate records, empty content, broken source URLs, invalid JSON/CSV, and representative question coverage.
- Rebuild the heading search index whenever pages or searchable headings change; keep it in the same directory as the HTML pages.
- Optimise the owner image with a responsive modern format (WebP/AVIF) plus a suitable fallback, explicit dimensions, and lazy loading where it is not the LCP image. Keep the original until visual and responsive checks pass.

## Accessibility release gate
Run automated checks and manual keyboard/screen-reader checks. Cover landmarks, heading order, accessible names, form labels and errors, focus visibility/order, dialog focus management, escape behaviour, contrast in all three themes, zoom/reflow, reduced motion, touch targets, and dynamic status announcements. Test at minimum keyboard-only navigation plus NVDA with Firefox or Chrome; record browser, screen reader, pages, issues and retest status. Target WCAG 2.2 AA; automated scans alone do not establish conformance.


## Verified optimisation changes — 12 December 2026

- AI knowledge JavaScript payload reduced from 838,967 to 628,202 bytes (210,765 bytes / 25.1% smaller). The JSON mirror was reduced from 575,858 to 365,094 bytes. All 102 page records remain; the assistant derives duplicate search text from section content.
- Heading search index reduced from 269,902 to 209,456 bytes (60,446 bytes / 22.4% smaller) by moving repeated page titles into a 101-entry lookup map. All 1,335 heading records remain.
- The navigation search helper and the privacy/terms universal search pages now resolve titles through the shared title map.
- The owner-page graphic `owner.jpeg` (2,001,966 bytes; 1024 × 1536) now has responsive WebP variants: `owner-480.webp` (62,094 bytes) and `owner-960.webp` (174,320 bytes). The smaller variant is 96.9% smaller than the original. The original JPEG remains as the fallback. The image is a brand/services graphic, not a photograph of the owner; its alternative text now describes the visible graphic accurately.
- The Worker now has a repository source file at `ease-ai-worker/index.js`; the production version uses streaming request-size enforcement and JSON content-type validation. A live smoke suite checks origin rejection, unsupported methods, non-JSON rejection and chunked oversized requests.

## Release checklist
1. Review the diff and retain a clean rollback point.
2. Run HTML/JS syntax, link, duplicate-ID, search-index and AI knowledge QA.
3. Test all three themes and responsive layouts.
4. Test contact, feedback, career and consultation forms; production delivery requires the agreed controlled test and inbox receipt.
5. Verify Worker health, allowed origins, invalid-origin rejection, oversized-request rejection, rate-limit behaviour and secret binding presence without exposing secret values.
6. Run keyboard, screen-reader and contrast checks.
7. Deploy only after the release gate passes; smoke-test the live domain and keep the prior release available for rollback.

## 12 December 2026 — verification corrections

- The published Formspree endpoint accepted the authorised synthetic contact test with HTTP 200 and the website showed its success state. This proves endpoint acceptance only.
- A Gmail search was performed in `pawankeshari1999@gmail.com`, but that account is not the same address as the website's published contact address `contect.easeconsultancy@gmail.com`. The search found no matching test reference in the connected Gmail account or its Spam folder. Because the notification recipient configured inside Formspree was not inspected, destination delivery remains **unverified**, not failed.
- Do not submit another test until the actual Formspree notification recipient is confirmed. Verify the destination in the Formspree account or connect the correct recipient mailbox, then search for the unique test reference.
- Cloudflare's current Workers documentation states that native Rate Limiting bindings are evaluated per Cloudflare location and are approximate. The configured 12-per-60-second per-IP threshold is a useful abuse-control layer, not a strict global limit. Confirm the account's CPU limits, monthly usage bundle and Workers spending limit in the dashboard before making traffic or cost assumptions.
- The Cloudflare account identity was confirmed after reconnection, but a fresh account-resource review was not completed in this session. The previously inspected metadata showed `GEMINI_API_KEY` as a `secret_text` binding; its value was not exposed or copied.
- The latest committed server-side privacy guard adds an explicit no-sensitive-data reminder to AI responses when a visitor asks about PAN, Aadhaar, bank details, passwords, OTPs or tax-portal credentials.
- Automated axe-core scans remain a release gate. The new audit now waits for the versioned theme stylesheet to load before measuring contrast. Do not report WCAG conformance until this scan passes and manual keyboard/NVDA checks are recorded.

## Known verification boundaries
A repository scan, static code review, or Cloudflare configuration read is not proof of end-to-end email delivery, real-user accessibility, or production runtime limits. Mark these items verified only after the corresponding live test evidence is recorded.


## Shared asset cache versioning

- The idempotent updater is `scripts/bump-asset-cache.mjs`; its workflow is `.github/workflows/asset-cache-bump.yml`.
- It updates the cache keys for `ease-ai-assistant.css`, `ease-ai-assistant.js`, `ease-nav-search.js`, and `heading-search-index.js` across HTML pages.
- Last run: 12 December 2026. GitHub Actions committed the cache-busted URLs across 102 HTML files.
- Trigger the workflow only when intentionally refreshing shared browser assets, using a commit message containing `[bump-asset-cache]`.
- After the workflow bot commit, make a normal repository commit to trigger the production Pages deployment and smoke tests.

## Formspree production test result

- The authorised dummy contact submission was accepted by Formspree with HTTP 200.
- Test subject: `[TEST] Website enquiry – Ease Consultancy`.
- The test used a synthetic QA identity and contained no customer or financial data.
- Inbox receipt remains unverified until the destination mailbox is checked; HTTP 200 confirms endpoint acceptance only.


## Service document intake and multi-file uploads — 12 December 2026

- Added the shared browser module `ease-document-intake.js` to the homepage and the service pages. It renders a service-specific preparation checklist, official portal links where an official checklist exists, and a multi-file document enquiry form.
- The homepage hero and Quick Service Finder include a **Quick Submit Documents** link to the intake form.
- Current front-end limits: maximum 8 files, 8 MB per file and 20 MB combined. Accepted extensions: PDF, JPG/JPEG, PNG, DOC/DOCX, XLS/XLSX and CSV.
- Document-intake submissions are routed by `ease-form-handler.js` to the Cloudflare Worker endpoint `/api/documents/upload`; they are not sent through the ordinary Formspree enquiry endpoint. The Worker stores these uploads in private Google Drive folders after validating the configured Drive owner.
- The ordinary contact, feedback, career-interest and consultation forms continue to use the existing Formspree endpoint. Do not change that endpoint as part of Worker hardening.
- Cloudflare metadata read on 13 December confirms the Worker has the `DRIVE_TOKEN_STORE` KV binding and the four named secret bindings. Secret values, KV token contents, Drive OAuth status and a real sample-file upload were not read or tested in this review. Treat end-to-end document delivery as unverified until a harmless, non-sensitive sample PDF is confirmed in the approved owner account.
- Server-side document upload validation enforces a maximum of 8 files, 8 MB per file and 20 MB combined. Production Worker source now enforces a streaming request cap of 20 MB plus 256 KB multipart overhead before `formData()` parsing, including requests with no `Content-Length`. Extension and file-signature checks remain in place. CI regression tests cover chunked oversized requests and normal multipart parsing; production upload receipt still requires a separate harmless sample-file test.
- The browser's file checks are usability controls only; the Worker remains the server-side enforcement boundary. Do not store customer uploads in GitHub, website assets, logs or AI knowledge files.
- Never put customer uploads, sample identity records or client financial papers in GitHub, the website asset folders or AI knowledge files. The document-intake form does not send files to the AI assistant.
- Checklist content distinguishes official portal requirements from engagement-specific supporting records. Official sources are linked in the interface; recheck portal instructions before each filing because requirements can change.


## 13 December 2026 — security hardening review

- An isolated feature branch `security-hardening-2026-12-13` was created from the then-current `main` head before changes; no branch-protection rule was changed. The security changes were subsequently committed to production `main` as `c91e8f05e3c0857abad21531ab9f4f63ba0122b8` and the matching Worker source was deployed on 13 December 2026.
- Added a server-side streaming cap to the document-upload endpoint before multipart parsing. Cloudflare production metadata and deployed module source were independently verified on 13 December 2026; the active Worker version matches the production source commit above. The existing per-file, file-count, aggregate-file-size and file-signature validations remain unchanged.
- Added a public `/.well-known/security.txt` disclosure contact and explicitly included the hidden `.well-known` directory in the Jekyll build configuration.
- Cloudflare read-only settings review confirmed exact origin configuration, the secret binding names, the private Drive KV binding, a 12-per-60-second native rate-limit binding, disabled preview URLs and disabled invocation logging. Secret values were not accessed.
- No active DNS zone for the production domain was visible to the connected Cloudflare account. Zone-level WAF or firewall changes remain out of scope until the authoritative DNS/zone account is identified.
- Traffic-spike monitoring is not equivalent to path-level intrusion detection. Cloudflare's native Worker rate limiter is regional and approximate; a usage alert is not a blocking control.
- Repository QA regression tests and the 13 December live production smoke suite passed. The live smoke suite verifies Worker health, origin rejection, method/content-type guards and the AI JSON body cap; it does not yet exercise the multipart upload route. Keep end-to-end document delivery marked unverified until a live oversized multipart-boundary test and harmless sample PDF receipt in the approved Drive owner account are confirmed.


## 14 December 2026 — 18-lock security review and Worker hardening

- Reviewed the 18 controls shown in the supplied website-security video against the current repository source and Cloudflare Worker configuration.
- Added HSTS (`max-age=31536000`) and a restrictive Permissions Policy to Worker API and document-upload responses. Existing defensive headers were retained.
- Added matching expectations to `scripts/security-regression.mjs`.
- Pull request #11 passed Website QA, including the security regression tests, and CodeQL Advanced; it was merged as `1e0b71f2cf68f22c1b4d8b452f5510b6511de2f5`.
- Deployed the Worker using the content-only endpoint so configuration and metadata were not replaced. Live health verification returned HTTP 200. The Worker deployment is 100% on version `73dc3953-7b72-4e57-9abc-fa8653c1f83e`.
- Post-deployment checks confirmed the existing `GEMINI_API_KEY`, Google OAuth client secrets, Drive token-encryption secret, Drive KV binding, allowed-origin setting, native rate-limit binding, Standard usage model, and disabled logging/traces/previews remained configured. Secret values were not read.
- The HSTS/Permissions Policy change is scoped to the Worker hostname. The Cloudflare account returned no active DNS zone for `easeconsultancy.in`; primary-domain HSTS, CSP, WAF and edge rules remain unverified and were not changed.
- Full Git-history secret scanning is still pending; current indexed-source searches are not exhaustive history scanning. The document-upload path's source-level validation is present, but an end-to-end harmless sample-file receipt has not been re-proven in this review.
- No public website page, Formspree endpoint, AI response logic, OAuth flow, upload limits, or existing Worker binding was intentionally changed.


## 14 December 2026 — completed checks and outstanding access items

- Full-history Gitleaks workflow scanned 451 commits / ~23.84 MB of Git history on the fetched refs; no leaks were found. The workflow is checksum-verifying the Gitleaks CLI and is scheduled to run daily.
- Added Dependabot configuration for weekly GitHub Actions update pull requests. The static production website has no `package.json` or lockfile; no application runtime npm dependency tree was found. CI-only Playwright/axe tooling is installed during the test run rather than declared in an app manifest.
- The shared theme stylesheet was changed from cache version `20261213-a11y-v13` to `20261214-a11y-v14`. The cache-version workflow rewrote the shared asset references across 104 HTML files. This forces visitors and the accessibility runner to fetch the updated theme CSS instead of stale cached content. The static Website QA gate passed; the responsive/browser accessibility suite must be rechecked against the new cache version before marking its release gate green.
- Live browser spot checks of the homepage update filter and Services quick links now report contrast ratios above 7:1 in all three themes for the examined controls. These spot checks do not substitute for the full sitemap axe scan.
- Primary-domain response headers were checked directly. The apex domain redirects HTTP to HTTPS; `www` redirects to the apex. The GitHub Pages response currently returns no HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy or Permissions-Policy headers.
- DNS records show GoDaddy nameservers and GitHub Pages A records. The connected Cloudflare account has no active zone for the primary domain, and no GoDaddy DNS account action is available in the current connection. No risky DNS/CDN change was attempted. A domain-level CDN/proxy migration or GoDaddy DNS change remains blocked by access and must be planned before applying edge headers/WAF.
- GitHub reports `main` as unprotected. The current repository connection cannot configure branch protection. Enable required pull requests, required passing checks (Website QA, CodeQL, full-history Gitleaks and Responsive browser QA), disallow force-pushes/deletions, and require up-to-date branches in GitHub repository settings.
- One harmless production sample CSV was accepted by the document-intake Worker with HTTP 200, `ok: true`, one file uploaded and reference `EC-20261214-21MEIX_5`. The test used only synthetic data and was not a customer enquiry. The endpoint returns success only after the private Drive upload and manifest creation; no separate Drive UI inspection was performed in this review.
- Main-domain branch protection and primary-domain response headers are outstanding account-control tasks. The automated controls now in the repo run on push/PR, but do not yet enforce merge restrictions on the unprotected main branch.


## CI dependency maintenance — 14 December 2026

- Updated GitHub Actions references used by website QA, responsive browser QA, cache versioning and owner-image optimisation from `actions/setup-node@v6` to `@v7`, and from `actions/upload-artifact@v4` to `@v7`. This removes the old upload-artifact v4 Node 20 runtime warning path and aligns the workflows with the current action major releases checked on 14 December 2026.
- Added `.gitignore` rules for local `.env*` and `.dev.vars*` files, service-account JSON, private certificate/key files, local tool state, dependency folders, test output, logs and OS metadata. `.env.example` remains allowed for safe templates.
- Dependabot is configured to raise weekly updates for GitHub Actions. This website has no app-level `package.json` or lockfile; the static site does not expose an npm runtime dependency tree for `npm audit`. Playwright, axe-core and Sharp are installed only in CI tasks when required.
- The current repository metadata still reports `main` as unprotected. Branch protection cannot be configured with the available repository connection. Require pull requests and passing Website QA, CodeQL, Gitleaks and Responsive browser QA before merging through GitHub repository settings.

## 14 December 2026 — final responsive and WCAG retest (theme v15)

- Shared theme stylesheet cache version 20261214-a11y-v15 was published across 104 HTML pages. CSS remains component-scoped to navigation, update filters, Services jump links and the Services secondary CTA; existing page copy and Services-page commented content were not changed.
- The browser audit waits for the theme transition to settle before measuring computed colours. This avoids taking contrast readings during intermediate animation frames.
- Latest validated code revision: 109baebe32ddca622b639f84eb4b28dc16c19635.
- Responsive browser QA result: 102 sitemap routes, 204 desktop/mobile page checks, zero horizontal-overflow/navigation-search/JavaScript failures, zero spacing warnings, and zero missing-main warnings.
- WCAG 2.2 AA / axe-core result: 102 routes, 133 theme/viewport scans, 6 keyboard checks, 0 failed keyboard checks, 0 axe violations, and 0 page failures. The responsive browser workflow passed.
- The critical Chromium journeys passed. Production Pages deployment, Website QA, live production smoke, CodeQL Advanced and full-history Gitleaks also passed on this code revision.
- Retain manual NVDA screen-reader testing as a separate release sign-off. It must be performed on a Windows device with NVDA and Edge or Firefox using docs/NVDA-MANUAL-CHECKLIST.md; automated axe and keyboard checks are not equivalent.
- Formspree accepted the authorised synthetic test with HTTP 200 on 12 December 2026. Destination inbox receipt remains unconfirmed and must not be described as delivered until the mailbox is inspected.
- The primary GitHub Pages domain still does not serve the expected security response headers. DNS indicates GoDaddy authoritative nameservers and GitHub Pages A records; the connected Cloudflare account does not contain an active zone for the domain. Resolve with the authoritative DNS/CDN account before changing edge headers or WAF.
- The GitHub main branch remains unprotected. The connected GitHub integration returns 403 for branch-protection access; repository owner/admin must enable required PR reviews and required passing checks in repository settings.
