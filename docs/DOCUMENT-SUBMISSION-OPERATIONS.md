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

The secure Drive storage module has been added to the existing Cloudflare Worker and deployed with a dedicated KV token store. The public website has **not** yet been switched: it continues using the existing Formspree document endpoint until owner OAuth is configured and a real sample upload is verified.

Approved storage owner: `contect.easeconsultancy@gmail.com`.

Google Cloud setup progress:
- Project created: `Ease Consultancy Drive Intake` (project ID: `ease-consultancy-drive-intake`).
- Google Drive API enabled in that project.
- Google Auth Platform setup is currently blocked at the required human acceptance of the **Google API Services: User Data Policy**. No legal agreement has been accepted by automation.
- OAuth branding, privacy URL, scopes, test-user registration, web client, and client credentials remain incomplete until that acceptance is completed.

The Drive integration uses the minimum `drive.file` scope and creates private, owner-owned submission folders. Refresh tokens are AES-256-GCM encrypted before storage in the bound KV namespace. Required Worker secrets are `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` and `DRIVE_TOKEN_ENCRYPTION_KEY`. The exact redirect URI and Google Cloud configuration are documented in `ease-ai-worker/README.md`.

Do not remove the existing Formspree route or switch the public form until:
1. Google Auth Platform branding/audience setup is saved after the owner accepts the required Google API Services: User Data Policy.
2. The OAuth consent settings include the privacy policy URL and only the required `openid`, `email`, and `drive.file` scopes.
3. The web OAuth client has the exact callback URI.
4. All three Worker secrets are present.
5. The callback verifies `contect.easeconsultancy@gmail.com`.
6. A harmless sample PDF is successfully stored and verified in the owner's private Drive.
7. The website's document form handler is updated and end-to-end tested.

The ordinary contact and consultation forms are not part of this migration and remain on Formspree.
