# Secure Customer Document Handling

## Scope and current controls

The document-intake Worker accepts a limited set of file types, validates basic signatures and supported Office ZIP structures, applies per-file and aggregate size limits, and requires Turnstile. These checks are **not antivirus**.

New submissions that include files are stored under:

- `Ease Consultancy - Customer Documents/`
  - `Pending Malware Scan - Quarantine/`
    - `EC-...` submission folder
  - `Malware Scan Cleared - Ready for Review/` (destination for authorised staff after a clean scan)

Both folders are created as private Drive folders under the private storage root. The public upload response identifies file submissions as `pending_malware_scan`. The private tracking register uses the status `Pending malware scan — quarantined; do not process`.

No automated malware scanner is integrated in this release. Do not tell customers or staff that uploads are antivirus-scanned automatically.

## Manual interim malware screening

Until an approved automated scanner is deployed:

1. Only an authorised staff member may access the restricted Drive folders.
2. Do not open, preview, forward, or process files in the quarantine folder.
3. Download the submission to an approved, up-to-date Windows workstation with Microsoft Defender protection and security intelligence current.
4. Scan the downloaded submission using Microsoft Defender's custom scan. Do not use public multi-scanner upload websites for customer tax, identity, payroll, banking, or financial documents.
5. If a threat is detected, do not open or share the file. Follow the organisation's endpoint-security incident process, inform the owner, and record the submission reference and outcome.
6. Only after a clean scan, move the entire submission folder into `Malware Scan Cleared - Ready for Review` and update its private register status to `Security scan cleared — [reviewer initials] — [date/time IST]`.
7. If the scan cannot be completed or the endpoint scanner is unavailable, leave the folder quarantined. Fail closed.

A clean endpoint scan is an interim manual control, not a claim of server-side scanning or a guarantee that a document is harmless.

## Retention dry-run

The Worker exposes a scheduled handler that reads folder metadata only and stores a summary at the existing KV binding key:

`retention-dry-run:latest`

The report contains counts by age band (0–30, 31–90, 91–180, 181–365, and 366+ days), an unknown-date count, a truncation indicator, and `deletionsPerformed: 0`. It deliberately does not store customer names, email addresses, file names, or Drive links.

The age bands are reporting categories only. They are **not retention periods** and must not be used as an automatic deletion rule. No customer files, folders, or register rows are deleted or moved by the scheduled handler.

## Legal-hold register

The retention reporter reads a separate, owner-maintained KV register through the Worker binding `RETENTION_HOLD_STORE`. Bind that name to the dedicated namespace `EASE_RETENTION_LEGAL_HOLDS` before deploying the Worker version that contains legal-hold handling. Do not place legal-hold entries in the Drive OAuth-token namespace.

The register key is `legal-holds:v1`. Its value is JSON with this shape:

```json
{
  "schemaVersion": 1,
  "reviewedAt": "2026-12-20T03:00:00.000Z",
  "folderIds": ["PRIVATE_GOOGLE_DRIVE_FOLDER_ID"]
}
```

Only private Google Drive submission-folder IDs belong in `folderIds`. Do not store customer names, email addresses, document names, file contents, or private Drive URLs. Keep the register in the private Cloudflare KV namespace; never commit populated values to GitHub or paste them into public tickets.

The owner must inspect the private register and relevant records before writing it. An empty `folderIds` array is valid only after the owner has explicitly reviewed the relevant records and confirmed there are no active legal holds. Update `reviewedAt` whenever the register is reviewed. Add a folder ID when a hold is placed; remove it only after the responsible owner confirms in writing that the hold has been released. Do not set an automatic expiry for legal holds.

The report counts registered held folders separately and excludes them from age bands. A missing or malformed register, or an unmatched hold entry, sets `legalHoldReviewRequired` and blocks retention review. A truncated scan or unknown creation dates also blocks retention review. A configured register does **not** approve deletion: `deletionReady` remains `false` and `deletionsPerformed` remains `0`. The reporter is still read-only.

The current production Worker must not be assumed to have this protection until the new `RETENTION_HOLD_STORE` binding and reviewed Worker version are deployed and verified. A PR or a configured-but-unbound namespace is not production activation.

### Enable the daily Cron Trigger after deploying the Worker code

In Cloudflare Dashboard:

1. Open the Ease Consultancy Worker.
2. Go to **Settings → Triggers → Cron Triggers**.
3. Add `0 3 * * *` (daily at 03:00 UTC / 08:30 India Standard Time).
4. Save the trigger and confirm the next scheduled execution.
5. After the first run, inspect Worker logs for `retention_dry_run_completed` and inspect the KV value `retention-dry-run:latest` in the existing `DRIVE_TOKEN_STORE` namespace.

The Cron Trigger is a dashboard setting and is not activated merely by merging source code. Deploy the Worker module update first, then add the trigger.

## Before enabling any deletion automation

The owner must approve a record-category retention schedule with appropriate professional/legal input. It should distinguish enquiry-only uploads, active client engagement files, accounting/tax records subject to statutory requirements, disputes/legal holds, and security logs. Verify the schedule against applicable Indian law and actual engagement requirements. Implement a report-only period first, review candidate records, and require explicit approval before any deletion job is introduced.

## Operational safeguards

- Never make the customer Drive folder public.
- Never copy customer documents into the public GitHub repository.
- Never put OAuth tokens, customer identifiers, or private Drive URLs in source code or logs.
- Do not enable automated deletion as part of this dry-run release.
- If the Drive token is unavailable, the scheduled job must fail without changing customer data.
