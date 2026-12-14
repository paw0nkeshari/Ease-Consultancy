# Security Policy

## Scope
This policy applies to the public Ease Consultancy website, its static assets, client-side JavaScript, enquiry forms, and the Cloudflare Worker used by the AI assistant.

## Supported deployment
The supported deployment is the currently maintained production version on the official Ease Consultancy domain. This repository is continuously maintained; version numbers in this policy do not represent separate supported releases.

## Reporting a vulnerability
Please report suspected security issues privately to the website owner through the contact details published at https://easeconsultancy.in/contact.html. Do not publish exploit details, customer information, credentials, or proof-of-concept data in public issues.

Include:
- A concise description and affected URL/component.
- Reproduction steps and impact.
- A safe proof of concept that does not access, alter, or disclose another person's data.
- Your preferred contact method.

Please allow up to five business days for an initial acknowledgement. We will investigate, provide updates where practical, and coordinate a fix and disclosure timeline. We may decline reports that are duplicates, out of scope, or not reproducible; we will explain the decision where possible.

## Scope and safe-harbour expectations
In-scope examples include cross-site scripting, access-control failures, exposed secrets, unsafe form handling, security misconfiguration, and vulnerabilities in the AI Worker that affect this site.

Do not:
- Test against real visitors or submit unsolicited messages to production forms.
- Access, download, modify, or retain personal or confidential data.
- Perform denial-of-service, high-volume scanning, social engineering, or physical testing.
- Publish a vulnerability before coordinating a reasonable remediation window.

Research conducted in good faith, within this policy, and without causing harm is welcome. This policy does not grant permission to violate applicable law or third-party terms.

## Security baseline
- Never commit API keys, tokens, passwords, private customer data, or production secrets.
- Keep the Gemini API key in Cloudflare Worker secret storage; browser code may contain only the public Worker endpoint.
- Validate request origin, method, content type, size, and input on the Worker. CORS is not authentication.
- Keep production dependencies and GitHub Actions permissions minimal and reviewed.
- Do not use production personal data for test submissions.
- Treat AI responses and user-provided content as untrusted; do not present generated regulatory guidance as authoritative professional advice.

## Maintenance
Review this policy whenever the hosting architecture, data flows, or vulnerability-reporting contact changes. Review Worker secrets and access permissions at each release and immediately after suspected exposure.


## Website document-intake controls

The document-intake form posts multipart submissions to the Cloudflare Worker endpoint configured in `ease-form-handler.js` (`/api/documents/upload`). The Worker enforces a maximum of 8 files, 8 MB per file and 20 MB combined, with an allowlist of PDF, JPG/JPEG, PNG, DOC/DOCX, XLS/XLSX and CSV. It checks file signatures for supported binary formats and stores uploads in a private Google Drive folder using the document-storage owner's OAuth grant. The security-hardening release adds a streaming request cap before multipart parsing. Cloudflare production metadata and the deployed module source were independently checked on 13 December 2026: Worker `ease-consultancy-ai` was running the `c91e8f05e3c0857abad21531ab9f4f63ba0122b8` source version with the 20 MB plus 256 KB streaming multipart cap before `formData()` parsing. On 14 December 2026, a synthetic production CSV upload returned HTTP 200, `ok: true`, one uploaded file and reference `EC-20261214-21MEIX_5`; the Worker only returns success after the private Drive upload and manifest creation. A separate synthetic PDF was also accepted and located in the private Drive folder during the 12 December QA. These were test files only, not customer records. CI additionally checks oversized chunked requests and multipart parsing. This confirms the application upload path and receipt, but is not a substitute for recurring monitoring or antivirus scanning. This is an initial enquiry channel, not a customer portal or government filing workflow.

The Worker verifies the approved Drive owner account and uses encrypted OAuth-token storage in the `DRIVE_TOKEN_STORE` KV binding. The synthetic upload tests on 12 and 14 December 2026 verified that the application can store test files through the production Worker in the private owner Drive folder. No customer data was used. Do not store customer documents in this repository, public website assets, request logs or AI knowledge files. The Drive integration should be re-tested after OAuth, Worker or storage changes.

Formspree remains the destination for ordinary contact, feedback, career-interest and consultation forms. Do not change its configured endpoint without an approved migration and a separate delivery test.


## Worker response headers and production scope — 14 December 2026

The deployed Worker API and document-upload responses now include:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: no-referrer`
- `Strict-Transport-Security: max-age=31536000`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

The standalone Google OAuth callback HTML also uses a restrictive Content Security Policy. These Worker response headers apply to the Worker's `workers.dev` hostname; they do not establish HSTS or a Content Security Policy for the primary `easeconsultancy.in` website.

The Cloudflare account inspection on 14 December 2026 did not return an active DNS zone for `easeconsultancy.in`. Therefore, no primary-domain DNS, WAF, edge rate-limit or response-header changes were made. Do not claim those protections are configured until the active DNS/CDN provider and its response headers are independently verified.

The 14 December Worker response-header change passed the repository Website QA security-regression suite and CodeQL Advanced before deployment. A live Worker health request returned HTTP 200 after the content-only deployment. Existing Worker bindings, secret names, Standard usage model, logging/trace settings and preview setting were rechecked after deployment; secret values were never read or exposed.

The later 14 December 2026 release completed a checksum-verified full-history Gitleaks scan across 451 commits (approximately 23.84 MB); no leaks were found. The synthetic production upload receipts are recorded in the dated closeout section below.


## Full-history scan, live intake verification and primary-domain findings — 14 December 2026

- A checksum-verified Gitleaks CLI scan used a full-history checkout and scanned 451 commits / approximately 23.84 MB across the fetched Git refs. Result: **no leaks found**. This is a dated scan result, not a guarantee against future commits or unreachable Git objects.
- One isolated, synthetic CSV upload was submitted through the production document-intake Worker. The Worker returned HTTP 200, `ok: true`, one uploaded file and reference `EC-20261214-21MEIX_5`. The Worker validates the approved storage-owner identity, uploads the file and a submission manifest to the private Drive folder, and only then returns success. The uploaded test record contains no customer or real personal data. This confirms application-to-Drive acceptance; an independent visual inspection of the Drive folder was not performed in this review.
- The public primary domain responds over HTTPS and redirects HTTP to HTTPS (301); `www` redirects to the apex domain (301). On 14 December 2026, the primary GitHub Pages response did not return HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy or Permissions-Policy headers.
- DNS inspection returned GoDaddy authoritative nameservers and GitHub Pages A records for the apex domain. The connected Cloudflare account has no active DNS zone for `easeconsultancy.in`; its Worker hardening therefore does not protect the primary GitHub Pages response. No DNS or CDN migration was attempted.
- Repository metadata reports the `main` branch as unprotected. The current GitHub integration did not provide permission to read branch protection details or change branch protection. Enable branch protection from repository settings before treating the branch as protected.
- `.github/dependabot.yml` now schedules weekly GitHub Actions dependency update PRs. The repository has no `package.json` or npm lockfile, so application runtime `npm audit` is not applicable. Browser QA currently installs Playwright and axe-core as CI tooling; it is not a production-site npm dependency manifest.
- The Worker endpoint's HSTS and Permissions Policy apply only to the Worker's `workers.dev` origin; they do not alter headers served by GitHub Pages on the primary domain.


## Private customer enquiry register — 14 December 2026

The document-intake Worker maintains a Google Spreadsheet titled `Ease Consultancy - Customer Enquiry Register` inside the existing private `Ease Consultancy - Customer Documents` Google Drive folder. The register stores one row per accepted document-intake submission: India Standard Time timestamp, unique reference, customer name, email, mobile number, service, enquiry message, source page, document count and names, up to eight private Drive file links, private submission-folder link, total upload size and status. Document bytes remain in private Drive folders; they are not embedded in the spreadsheet. No public or link-sharing permissions are created.

The Worker must complete the private Drive file uploads, submission manifest and Google Sheets row append before returning `ok: true`. If the register write fails, the newly-created submission files and folder are removed and the customer is not shown a success receipt; the browser retains the entered fields and selected files for retry. The spreadsheet ID is kept in the existing `DRIVE_TOKEN_STORE` KV binding. The integration uses the existing limited Google `drive.file` OAuth grant for a spreadsheet created by this application; it does not request the broader sensitive `spreadsheets` scope. Google Sheets API (`sheets.googleapis.com`) must be enabled in Google Cloud project `ease-consultancy-drive-intake` before the first live submission can be recorded. No spreadsheet row or live Sheets delivery is claimed until a synthetic end-to-end submission is confirmed.
