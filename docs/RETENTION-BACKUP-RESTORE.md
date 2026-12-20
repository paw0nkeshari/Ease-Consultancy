# Customer Document Backup and Restore Readiness

**Review date:** 20 December 2026  
**Status:** NOT VERIFIED — deletion remains prohibited.

## Evidence reviewed

The repository and deployed Ease AI Worker configuration were reviewed for a backup/export job, a separate backup-storage binding, documented recovery points, and a completed restore drill. No such implementation or successful restore evidence was found in the code and release records reviewed.

This is not proof that no account-level backup feature exists in the document-storage Google account. The Google Drive account itself was not directly inspected during this review, so account-level backup settings, version history, retention, and restore capabilities remain unverified.

The Worker currently stores customer submissions in a private Google Drive account and keeps a private enquiry register. The scheduled retention function only reads folder metadata and writes an age-band report to KV. The report is not a backup of customer documents.

## Required backup design before any deletion feature

The owner must approve a backup design that is independent of the live customer-document folder. At minimum:

1. **Separate failure boundary:** Keep backups in a separate protected storage location or account, not only another folder under the same primary Drive account. Document who can administer both locations.
2. **Scope:** Include the document bytes, folder hierarchy, necessary metadata, and the private enquiry-register records needed to reconnect a submission to its documents. Do not copy OAuth refresh tokens or unrelated credentials into the backup.
3. **Confidentiality:** Keep backups private, encrypted in transit and at rest, restrict access to named authorised operators, and log backup/restore activity. Never place customer records in GitHub, public links, chat attachments, or public multi-scanner services.
4. **Recovery objectives:** Approve a backup frequency, recovery-point objective (maximum acceptable data loss), recovery-time objective, and backup retention schedule by record category. These are owner decisions, not assumptions in the Worker.
5. **Integrity:** Record backup run ID, timestamp, object count, bytes, and checksums in a private operational log that contains no customer names or document contents.

## Safe restore drill

Perform the first drill only with synthetic, non-customer test data in a restricted test folder. Do not use a real customer submission as the test fixture.

1. Create a dummy folder and a small dummy document with no personal, tax, financial, or identity data.
2. Record the test file's SHA-256 checksum, byte size, MIME type, and expected folder path.
3. Run the proposed backup process and confirm that the test folder and document appear in the independent backup destination.
4. Use only the disposable test fixture to simulate a missing or damaged source. Restore the backup into a **new, separate test destination**; do not overwrite a live customer folder.
5. Recalculate the restored file's SHA-256 checksum and compare it with the original. Check byte size, MIME type, folder hierarchy, and access permissions.
6. Verify that the restored file is private and that the restored register/test metadata points to the restored test object, not the original production storage.
7. Record the backup run ID, restore run ID, start/end timestamps, counts, checksum match, access-control result, operator, and any exceptions. Remove temporary test data only after the owner has reviewed the evidence.

A drill passes only when the independent backup can restore the test fixture and the integrity/access checks match. A successful upload, a folder listing, a Drive trash restore, or an untested version-history feature is not evidence of an independent backup restore.

## Approval gate

Do not implement or enable automated deletion until all of the following are evidenced:

- An owner-approved, record-category retention schedule reviewed with appropriate professional/legal input.
- A current legal-hold register with a documented review date and a process for adding and releasing holds.
- A successful restore drill from the independent backup destination.
- A documented backup schedule, access-control review, and restore test cadence.
- A reviewed deletion candidate report and explicit owner approval for the particular deletion run.

Until then, keep the Worker in `dry-run-only` mode, keep `retentionPolicy: "not-approved"`, and require `deletionsPerformed: 0`.

## Current completion record

| Control | Status as of 20 Dec 2026 |
|---|---|
| Read-only retention report | Verified |
| Legal-hold code path | Added in review branch; not deployed |
| Dedicated legal-hold KV namespace | Created; Worker binding not yet attached |
| Owner-populated legal-hold register | Not configured / owner review required |
| Independent document backup | Not verified |
| Successful restore drill | Not performed |
| Automated deletion | Disabled |

**Important:** A merged source change does not itself deploy a Cloudflare Worker. Production legal-hold protection is not active until the dedicated KV namespace is bound as `RETENTION_HOLD_STORE`, the reviewed Worker version is deployed, and the resulting report is verified.
