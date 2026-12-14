# Document intake — operational notes

## User-facing behaviour
- Homepage and Services directory contain a Quick Submit Documents entry point and upload form.
- Service pages render a service-matched checklist with official portal links where an authoritative published checklist exists.
- Official references are linked for GST, Income Tax, MCA, FSSAI, Udyam, DGFT IEC, Startup India DPIIT, IP India trademarks and EPFO employer registration.
- Where there is no single official public checklist (for example advisory, audit, valuation and lending support), the interface labels the list as typical supporting records rather than statutory requirements.
- Udyam's official portal says no proof or documents need to be uploaded for registration itself. The Income Tax Department says supporting papers are referred to during ITR preparation and are not attached to the ITR.

## Upload implementation
- Shared script: `ease-document-intake.js`, loaded by `ease-nav-search.js`.
- Document endpoint: `https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/documents/upload`.
- Shared handler: `ease-form-handler.js` using browser `multipart/form-data`.
- Accepted formats: PDF, JPG/JPEG, PNG, DOC/DOCX, XLS/XLSX and CSV.
- Limits: 8 files maximum, 8 MB per file, 20 MB combined.
- Uploads are optional. The user provides name, email, phone, service and optional context, then confirms authority to share the documents.
- Each accepted submission creates a private Drive folder and a `submission-details.json` manifest in the approved owner's Drive.
- Files are not processed by the website AI assistant.
- Ordinary contact, consultation, career and feedback forms continue to use Formspree; only the dedicated document-intake form uses Drive.

## Storage and validation
- Owner: `contect.easeconsultancy@gmail.com`.
- Root folder: `Ease Consultancy - Customer Documents` in the owner's My Drive.
- Folders and files are not shared publicly or with other recipients by default.
- The Worker validates permitted file extensions and basic signatures for PDF/JPEG/PNG/Office formats. CSV validation is a basic text/NUL-byte check. This is not antivirus or malware scanning.
- Refresh tokens are encrypted using AES-256-GCM before they are stored in the dedicated Cloudflare KV namespace.
- Do not use real customer identity or financial records for test uploads. Never store uploaded documents in GitHub or the public site. File checks do not replace malware scanning or the owner's review.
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

The Google Drive migration has passed a real synthetic PDF upload and private-Drive verification. The dedicated document-intake form now posts to the Cloudflare Worker upload endpoint. Ordinary contact, consultation, career and feedback forms remain on Formspree.

Approved storage owner: `contect.easeconsultancy@gmail.com`.

Google Cloud configuration:
- Project: `ease-consultancy-drive-intake` (Ease Consultancy Drive Intake).
- Google Drive API enabled.
- OAuth audience: External; publishing status: In production.
- Branding: app name `Ease Consultancy Document Intake`, support/developer email `contect.easeconsultancy@gmail.com`, homepage `https://easeconsultancy.in`, privacy policy `https://easeconsultancy.in/privacy-policy.html`.
- OAuth scopes: `openid`, `email` / `userinfo.email`, and the limited `drive.file` scope only.
- Web OAuth client callback: `https://ease-consultancy-ai.ease-consultancy-ai-2026.workers.dev/api/drive/oauth/callback`.
- The owner completed Google consent and the Worker callback saved the encrypted refresh token for the verified owner account.
- The root folder `Ease Consultancy - Customer Documents` exists in the owner's My Drive and Google Drive reports it as **Private to you**.
- Google currently shows the Worker domain in its consent window while the friendly branding awaits Google's verification display status. The owner reviewed and approved the exact account and limited scopes; no broad Drive permission was requested.

Cloudflare production configuration:
- Secrets: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, and `DRIVE_TOKEN_ENCRYPTION_KEY` are configured alongside the existing `GEMINI_API_KEY`.
- KV binding: `DRIVE_TOKEN_STORE` uses the dedicated `EASE_DRIVE_OAUTH_TOKENS` namespace.
- The refresh token is encrypted with AES-256-GCM before being stored in KV.
- Worker compatibility date: `2026-12-12`; compatibility flag `formdata_parser_supports_files` is enabled so multipart attachments are parsed as File objects.
- Submission folders, submitted files and metadata manifests are created privately under the approved owner's Drive.

Verified synthetic upload:
- Reference: `EC-20261212-PTZ-K8I_`.
- Worker response: HTTP 200, `ok: true`, `uploadedFiles: 1`.
- Verified object: `ease-consultancy-drive-qa.pdf`, PDF, 670 bytes.
- Drive location: `Ease Consultancy - Customer Documents/EC-20261212-PTZ-K8I_ - drive-storage-qa`.
- Google Drive showed the file and folder as **Private to you**, owned by `contect.easeconsultancy@gmail.com`.
- This was dummy QA data only; no customer information was used.

Temporary QA page and diagnostic response fields are removed after verification. Do not use real customer identity or financial records for testing. A successful upload response alone is not sufficient; verify both the stored file and its private sharing state in the owner Drive.

Operational safeguards:
1. Keep the customer-facing upload form on the Drive endpoint only while the Worker upload path and Google owner token remain healthy.
2. If Drive is unavailable, show an error and preserve the customer's form fields/files for retry; do not silently send document attachments to Formspree.
3. Ordinary contact, consultation, career and feedback forms must continue using Formspree.
4. Keep the privacy policy aligned with the actual storage owner, private folder behavior, file validation limits and retention process.
5. Review submission folders, retention and deletion requests through the storage owner account.



## Google Sheets customer register

The document-intake Worker now writes a tracking row for every accepted document submission, including submissions where the customer does not attach a file. The first successful setup creates a private Google Spreadsheet titled **Ease Consultancy - Customer Enquiry Register**, with the tab **Client Submissions**, inside the approved owner Drive folder `Ease Consultancy - Customer Documents`. Its ID is cached in the existing `DRIVE_TOKEN_STORE` KV namespace under `customer-tracking-sheet-id`.

The row records: submitted date/time in IST, reference, customer name, email, mobile, service, enquiry details, source page, number of documents, document names, up to eight private per-file Drive links, the private Drive-folder link, total upload size and submission status. Each file remains a separate private Drive object; the spreadsheet stores metadata and links only. No public sharing permissions are created.

### Google Cloud activation and permission boundary

- Enable **Google Sheets API** (`sheets.googleapis.com`) in the existing project **ease-consultancy-drive-intake** before accepting customer submissions: https://console.cloud.google.com/apis/library/sheets.googleapis.com?project=ease-consultancy-drive-intake
- The existing owner OAuth grant already includes the limited `drive.file` scope. Google documents that `drive.file` is an accepted authorization scope for Sheets API operations on files created or opened by this application; do not add the broader sensitive `spreadsheets` scope and do not request broad Drive access.
- No new Google OAuth consent is required solely for this application-created spreadsheet when the existing `drive.file` grant is active.
- The Worker creates the spreadsheet on the first submission, moves it into the private owner Drive root folder, writes the header row, then appends each submission after the uploaded documents and JSON manifest have been stored.
- A submission is confirmed to the customer only when both Drive storage and the Sheets append succeed. If the Sheets write fails, the newly-created Drive submission folder and its files are deleted; the browser must retain the form data and selected files for retry.
- Do not put file bytes, PAN/Aadhaar, OTPs, credentials or unnecessary identity records into the spreadsheet. The spreadsheet is private to the storage owner; Drive file/folder links are not public links and require owner-account access.
- Verify the first live setup with a synthetic CSV/PDF only. Confirm one tracking row, the exact reference, and private file/folder access in the approved owner account before treating the feature as production-ready.


## Site-wide document entry point

The shared navigation controller provides a **Submit Documents** action in the header and footer across the website, including informational and contact pages that do not embed the full intake form. It routes visitors to the homepage intake form and carries the originating page slug in the `source_page` field and JSON manifest so the team can identify where each document enquiry began. The upload remains centralised; the full form is not duplicated on every page.
