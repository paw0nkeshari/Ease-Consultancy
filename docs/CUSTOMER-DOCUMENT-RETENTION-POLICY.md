# Customer Document Retention Policy — 90 Days After Service Completion

**Policy decision recorded:** 20 December 2026  
**Chosen review period:** 90 calendar days after the related service is marked completed.  
**Operational status:** Policy documented. A staff-operated register workflow is implemented in the open review branch; it is not live until the branch is merged and the Worker is deployed. Deletion remains disabled.

## 1. When the 90-day period starts

The 90-day period starts from the date and time the related service is actually marked **Completed** by authorised staff.

It does **not** start from:
- the customer upload date;
- the enquiry submission date;
- the date a staff member downloads the files;
- the Google Drive folder creation date; or
- the date a malware scan is completed.

The completion timestamp must be recorded in the private Client Enquiry Register in India Standard Time (IST). The review date is 90 calendar days after that completion date.

## 2. Required private register fields

The operational register needs these staff-maintained fields for each submission:

| Field | Required value |
|---|---|
| Service Status (private register column V) | Staff selects the current work state; use `Completed` only when the service is actually finished |
| Service Completed At (IST) (column W) | Staff manually enters the actual completion date and time in IST when marking the service Completed |
| Retention Review Due At (IST) (protected column X) | Formula-calculated as the completion timestamp plus 90 calendar days |
| Owner Retention Review Decision (owner-only column Y) | `Not reviewed`, `Retain — statutory/business/legal reason`, or `Approved for deletion — manual action only` |
| Retention Review Status (protected column Z) | Automatically shows missing completion date, not scheduled, not due, pending owner review, retain follow-up needed, retained, or approved for manual action |
| Next Retention Review Date (owner-only column AA) | Required when the owner chooses to retain the record for a further period |
| Owner Review Note (owner-only column AB) | Brief non-sensitive reason/category; do not repeat customer details or document contents |

The register keeps the existing Submission Status column U separate from the new service-work status in V. Staff updates V and W. The owner edits Y, AA and AB; Z is a protected automatic status formula. Formula columns X and Z are protected. The spreadsheet is set to India locale and Asia/Kolkata time zone.

After the reviewed Worker version is deployed, the daily retention run will attempt a non-destructive migration of the existing private register. It searches only within the approved private Drive root and proceeds only when exactly one matching spreadsheet is found. If no register or multiple matching registers are found, it reports `register-not-found` or `register-ambiguous` and does not create a duplicate or overwrite anything. The normal new-submission path can also apply the same migration. The migration adds headers, formulas and protections without rewriting existing customer rows. Existing records will need staff/owner review; the system must not guess completion dates from upload dates or folder creation times.

**Important limitation:** Staff manually enter the exact completion timestamp in W; the system does not automatically timestamp a staff click. The 90-day due date and review-status columns calculate automatically after that timestamp is entered. This is a private Google Sheet workflow, not a separate staff portal. Until the reviewed PR is merged, deployed, and confirmed against the private register, these controls are not live. The current Worker age-band report still uses Drive folder creation dates for inventory only; those age bands are not this policy.

## 3. Review at day 90

When the review date arrives, an authorised owner must check, for that specific record:

1. Whether any service, payment, correction, appeal, complaint, audit, or customer-request work remains open.
2. Whether an applicable Indian statutory, tax, accounting, professional, contractual, or other business recordkeeping obligation requires further retention. Obtain appropriate professional/legal input where necessary; this document does not determine statutory retention periods.
3. Whether a litigation, regulatory, investigation, or other legal hold is active.
4. Whether the record is needed to establish or defend a claim or resolve a pending customer matter.

If any reason to retain remains, record the reason and a next review date in the private operational register. Keep the corresponding folder in the private legal-hold register when a formal hold applies. Do not automatically expire a legal hold.

## 4. Deletion approval

A review date is **not** a deletion date. Reaching 90 days only makes a record eligible for owner review.

Deletion requires all of the following:
- the service is confirmed completed;
- the 90-day review date has passed;
- applicable statutory and business retention requirements have been checked;
- no active legal hold or unresolved matter applies;
- the legal-hold register is current, valid, and matched to the scanned folders;
- the scan is complete and has no unknown dates or truncation;
- an authorised owner explicitly approves the specific deletion candidate.

The current Worker must remain report-only. Keep `deletionReady: false`, `deletionsPerformed: 0`, and automated deletion disabled. Do not add a deletion job as part of this policy documentation change.

## 5. Security and records handling

- Keep customer documents in the approved private Google Drive storage.
- Restrict access to authorised staff and protect the Google account with multi-factor authentication.
- Do not copy customer documents into GitHub, chat, public links, or personal cloud accounts.
- Staff may download documents to perform the service, but local working copies must follow the organisation's approved endpoint and secure-cleanup process.
- Preserve an audit record of completion, retention review, hold decision, and any separately approved deletion without logging document contents or public links.

## 6. Current implementation status

| Capability | Status |
|---|---|
| Customer upload to private Google Drive | Existing intake capability |
| Staff processing within the service workflow | Operational business process |
| Service-completion timestamp | Staff-entered in IST in the proposed private register; not auto-captured |
| 90-day due date | Formula included in the review branch; not production verified |
| Day-90 owner review workflow | Owner-only decision, next-review date and note fields included in the review branch; not production verified |
| Legal-hold code path | In review branch; not deployed |
| Automatic deletion | Disabled |

This policy documents the owner's selected 90-day review period. The proposed code is still in an open draft PR and is not active in production. After merge and Worker deployment, the first scheduled retention run or new submission attempts the non-destructive register schema migration; production verification must confirm the migration status, columns, formulas, protections, and a dummy-only calculation before staff use it. It must not be described as live before that verification.
