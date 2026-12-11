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
