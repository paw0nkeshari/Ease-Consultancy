# Server-side Worker

This directory contains the source code for the website's server-side AI and document-intake service.

## Scope

- Processes website requests on the server.
- Calls external AI and storage services using credentials stored in the deployment platform's protected secret store.
- Validates visitor requests and uploaded content before processing.
- Sends a privacy-minimized owner notification after both private Drive storage and the private Google Sheets register confirm the submission. The Cloudflare `EMAIL` binding is restricted in production to the owner-approved recipient and the onboarded `notifications@info.easeconsultancy.in` sender; `DOCUMENT_NOTIFICATION_TO` is configured as a Cloudflare secret and must not be committed here. Notification emails contain submission/contact metadata only, never customer-entered message text or uploaded attachments. A notification failure is logged but does not undo a successfully stored enquiry.
- Keeps customer documents in private external storage; customer records and uploaded files must never be committed to this repository.

## Security and maintenance

- Do not commit secret values, OAuth tokens, private storage identifiers, customer records or internal deployment instructions.
- Keep server-side credentials in protected runtime configuration.
- Treat browser input, retrieved knowledge and generated responses as untrusted data.
- Run the repository's syntax, regression, secret-scanning and static-analysis workflows before merging changes.
- A source-code change is not a production deployment. Verify the deployed service and a harmless end-to-end test separately.
- File-structure checks are not antivirus scanning. New file submissions are kept in a private quarantine folder pending manual malware screening; do not process them before a clean scan.
- The scheduled retention handler is report-only. It records age-band counts, excludes folders in a separately maintained legal-hold register, and never deletes or moves customer data.
- A missing, malformed, or unmatched legal-hold register blocks retention review; it must never be interpreted as an empty hold list.
- Automated deletion remains disabled. Confirm record-category retention requirements, legal holds, and a successful independent backup/restore drill before any deletion design is considered.
- See `docs/SECURE-DOCUMENT-HANDLING.md` for malware screening and Cron setup, and `docs/RETENTION-BACKUP-RESTORE.md` for mandatory backup/restore readiness.
- See `docs/CUSTOMER-DOCUMENT-RETENTION-POLICY.md` for the owner's 90-day post-completion review policy and its current implementation gaps.
- See `docs/STAFF-90-DAY-RETENTION-WORKFLOW.md` for the proposed private-register steps staff follow after the service is marked completed.

This public source directory intentionally omits account identifiers, private endpoints, OAuth configuration, storage namespace names and internal runbooks.

## Production release and verification

Merging a change to this directory does **not** deploy the Worker automatically. Treat source review, version upload and production activation as separate release stages.

For each production release:

1. Start from an approved commit on the repository's `main` branch and upload the complete ES-module set (including `index.js` and `drive-storage.js`) as a new immutable Worker version.
2. Use strict binding inheritance from the latest Worker version. Verify that every existing binding is inherited by name and type; never copy secret values into source files, PRs, logs or upload metadata.
3. Inspect the uploaded version's metadata and binding list before deployment. Activate the new version using a 100% deployment only after the upload and binding checks succeed.
4. Compare the deployed module source with the reviewed GitHub commit. Verify Worker health and the production smoke checks for Origin, method, content type, request size, Turnstile, private Drive setup and upload rejection.
5. Re-run the responsive/browser and accessibility checks after the website release. Keep a rollback path through the previous immutable Worker version.

A green GitHub PR is not evidence that the production Worker has been updated. If the Worker source and `main` differ, report the deployment gap and do not mark the affected finding resolved.

The 17 December 2026 security release deployed the Worker sources from GitHub commit `ea5adb6e36f90d0601ec4e4d4862732b83db9866`. All ten existing runtime bindings were inherited, and the deployed `drive-storage.js` was verified against the reviewed source. This is a deployment record, not a promise that future repository changes deploy automatically.
