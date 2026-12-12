# Website Improvement Log

This log tracks public website improvements separately from the deferred AI work.

## December 2026 — Website-first content improvements

### Homepage
- Replaced generic homepage FAQ questions with practical information about service scope, who can enquire, what happens after an enquiry, and how fees and timelines are confirmed.
- Preserved the existing homepage layout, theme controls, navigation, forms, footer, and contact shortcuts.

### Main website pages
- Rewrote FAQs on Services, About, Contact, GST Services, Income Tax Services, and Accounting.
- Made the answers specific to each page instead of repeating the same template text.
- Kept statements conditional where requirements vary by taxpayer, entity, service scope, or applicable law.
- Avoided promises of statutory approvals, refunds, loan sanctions, fixed processing times, or guaranteed outcomes.

### High-intent service pages
- Rewrote FAQs on GST Registration & Return Filing, TDS Returns Filing, Loan Assistance, and MCA Filings / Director KYC.
- Clarified that GST liability and documentation are case-specific.
- Explained common TDS statement distinctions without implying that one statement applies to every payment.
- Clarified that loan preparation support does not guarantee lender approval or a particular rate.
- Explained that MCA filing obligations differ by entity, event, and financial year.

### Scope boundaries
- No changes were made to the Gemini Worker, Self AI fallback, AI knowledge index, or AI question library.
- Existing Services-page HTML comments and commented-out content were not intentionally changed.
- Existing service descriptions, prices, forms, contact details, and page URLs were left in place.

### Verification
- GitHub Actions website QA, responsive browser QA, CodeQL, GitHub Pages deployment, and live smoke checks are run after the changes. Results should be recorded from the latest workflow runs before calling the batch fully verified.


## 12 December 2026 — Security, AI/search performance and accessibility

- Replaced the generic security policy and refreshed the production maintenance guide.
- Version-controlled the deployed Cloudflare Worker source in `ease-ai-worker/index.js`.
- Hardened Worker request parsing with a streaming 18 KB cap and JSON content-type validation; deployed native regional rate limiting at 12 requests per minute per client IP.
- Preserved the Gemini secret binding, exact allowed origins, Standard usage model and production workers.dev endpoint; disabled preview URLs and enabled query-string redaction.
- Reduced the AI knowledge JavaScript payload by 25.1% and the heading search index by 22.4%, retaining all records and question mappings.
- Added keyboard focus management, focus trapping, Escape handling and focus restoration for the AI and visitor-feedback dialogs.
- Added a sitemap-wide axe-core WCAG 2.2 AA audit, corrected shared theme CSS ordering and contrast rules, and made the audit wait for the versioned theme stylesheet before scanning; manual NVDA checks remain a separate release gate.
- Added a server-side privacy reminder to AI responses when visitors mention sensitive identity, banking, login or tax-portal information.
- Corrected the Formspree test record: HTTP 200 confirms endpoint acceptance only. The connected Gmail account did not match the published contact address, so destination inbox receipt remains unverified pending access to the actual notification mailbox.
- Documented the Cloudflare native rate-limiter's region-scoped approximate behaviour to avoid treating 12 requests per minute as a strict global quota.
- Owner image compression and Formspree inbox-receipt confirmation remain subject to their respective binary asset and mailbox verification steps.


## 12 December 2026 — Service document submission feature

- Added a document-preparation and multi-file intake module across the homepage and 91 service pages, plus the Services directory.
- The feature displays service-specific checklist items and links to official government / regulator portals where a formal published checklist exists. Advisory and professional services without one universal official checklist are labelled accordingly.
- Added a homepage Quick Submit Documents entry point and the document upload panel on service pages.
- The interface currently allows up to 8 files, 8 MB per file and 20 MB combined, with PDF, image, Office document and CSV formats.
- The source code is deployed through the existing Formspree endpoint; real attachment delivery is not yet verified. Confirm the Formspree plan supports file uploads, enable submission storage and server-side file validation, then run one harmless sample-file test.
