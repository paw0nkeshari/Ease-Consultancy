# Document intake — operational notes

## User-facing behaviour
- Homepage and Services directory contain a Quick Submit Documents entry point and upload form.
- Service pages render a service-matched checklist with official portal links where an authoritative published checklist exists.
- Official references are linked for GST, Income Tax, MCA, FSSAI, Udyam, DGFT IEC, Startup India DPIIT, IP India trademarks and EPFO employer registration.
- Where there is no single official public checklist (for example advisory, audit, valuation and lending support), the interface labels the list as typical supporting records rather than statutory requirements.
- Udyam's official portal says no proof or documents need to be uploaded for registration itself. The Income Tax Department says supporting papers are referred to during ITR preparation and are not attached to the ITR.

## Upload implementation
- Shared script: `ease-document-intake.js`, loaded by `ease-nav-search.js`.
- Submission endpoint: existing Formspree form `mdenravb`.
- Shared handler: `ease-form-handler.js` using `multipart/form-data`.
- Accepted formats: PDF, JPG/JPEG, PNG, DOC/DOCX, XLS/XLSX and CSV.
- Interface limits: 8 files maximum, 8 MB per file, 20 MB combined.
- Uploads are optional. The user provides name, email, phone, service and optional context, then confirms authority to share the documents.
- Files are not processed by the website AI assistant.

## Required account-side activation / verification
Formspree documentation (updated 8 January 2026) says uploads are available on Personal, Professional and Business plans. Provider limits are 10 files per submission, 25 MB per file and 100 MB total. Before announcing the feature as fully operational:
1. Confirm the Formspree account plan for form `mdenravb`.
2. Enable file uploads and submission storage.
3. Configure Workflow file validation for allowed document types.
4. Review account storage quota and deletion / retention settings.
5. Submit one harmless, non-sensitive sample PDF and confirm it appears in the Formspree submission dashboard.
6. Confirm the correct notification recipient separately; email notification is not proof that an attachment is stored or retrievable.

Do not use real customer identity or financial records for test uploads. Never store uploaded documents in GitHub or the public site. Browser-side file checks are not a substitute for provider-side validation.

## Official reference pages
- GST portal registration checklist: https://tutorial.gst.gov.in/cbt/registration/gstregistration/course/story_content/external_files/GST_Registration_Document_Checklist.pdf
- Income Tax ITR-1 guide: https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/file-itr-1-sahaj-online
- MCA SPICe+ FAQ: https://www.mca.gov.in/content/mca/global/en/help-faq/faqs/company-services/incorporation/spiceplus-linked-filings.html
- FoSCoS document requirements: https://foscos.fssai.gov.in/home-document
- Udyam important information: https://udyamregistration.gov.in/Important.aspx
- DGFT IEC procedure: https://content.dgft.gov.in/Website/HBP%20Chapter%202%20.pdf
- Startup India recognition: https://www.startupindia.gov.in/content/sih/en/recognition-page.html
- IP India trademark filing workflow: https://ipindia.gov.in/application-workflow/trademark-filing-process
- EPFO OLRE registration checklist: https://epfindia.gov.in/site_docs/PDFs/OLRE_PDFs/OLRE_withDSC.pdf
- Formspree file upload setup and limits: https://help.formspree.io/articles/building-your-form/file-uploads


## Google Drive migration status (2026-12-12)

The secure Google Drive storage module is deployed in the existing Cloudflare Worker. The public website's document-upload form still uses Formspree; the customer-facing route is intentionally unchanged until the end-to-end Drive upload smoke test passes and the website handler/privacy policy are migrated.

Approved storage owner: `contect.easeconsultancy@gmail.com`.

Google Cloud configuration:
- Project: `ease-consultancy-drive-intake` (Ease Consultancy Drive Intake).
- Google Drive API enabled.
- OAuth audience: External; publishing status: In production.
- Branding: app name `Ease Consultancy Document Intake`, support/developer email `contect.easeconsultancy@gmail.com`, homepage `https://easeconsultancy.in`, privacy policy `https://easeconsultancy.in/privacy-policy.html`.
- OAuth scopes: `openid`, `email` / `userinfo.email`, and the limited `drive.file` scope only.
- Web OAuth client callback: `https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/drive/oauth/callback`.
- Google consent was completed by the storage owner, and the Worker callback saved the encrypted refresh token for the verified owner account.
- The root folder `Ease Consultancy - Customer Documents` exists in the owner's My Drive and Google Drive reports it as **Private to you**.
- Google currently shows the Worker domain in the consent window while the friendly branding awaits Google's verification display status. The storage owner reviewed and approved the exact account and limited scopes; no broad Drive permission was requested.

Cloudflare production configuration:
- Secrets: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, and `DRIVE_TOKEN_ENCRYPTION_KEY` are configured alongside the existing `GEMINI_API_KEY`.
- KV binding: `DRIVE_TOKEN_STORE` uses the dedicated `EASE_DRIVE_OAUTH_TOKENS` namespace.
- The refresh token is encrypted with AES-256-GCM before being stored in KV.
- Submission folders and files are created privately under the approved owner's Drive.

One-time upload verification:
- `scripts/live-smoke.mjs` supports a controlled synthetic PDF upload test only when a push commit message contains `[run-drive-upload-test]`.
- The test uses dummy QA contact details and a generated PDF labelled as synthetic; it does not submit through the public customer form.
- After a successful test, verify the returned reference and private Drive folder/file in the owner's Drive. The test creates a QA submission folder and manifest; remove them after review if desired.
- Never test with real customer identity or financial records. File-signature checks are basic type validation and are not malware scanning.

Do not switch the public document form from Formspree until:
1. The one-time synthetic PDF test returns HTTP 200 with `ok: true` and one uploaded file.
2. The corresponding submission folder and PDF are visible in the owner's private Drive.
3. `ease-document-intake.js` and `ease-form-handler.js` are updated so document-intake submissions use the Drive endpoint while ordinary contact, consultation and feedback forms remain on Formspree.
4. `privacy-policy.html` accurately explains private Drive storage, ownership, handling and retention before public activation.
5. End-to-end browser validation confirms customer document submissions no longer reach Formspree and ordinary forms still do.

The ordinary contact and consultation forms are not part of this migration and remain on Formspree.
