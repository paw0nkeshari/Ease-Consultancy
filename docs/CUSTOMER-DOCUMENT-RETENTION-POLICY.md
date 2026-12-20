# Customer Document Retention Policy — 90 Days After Service Completion

**Policy decision recorded:** 20 December 2026  
**Chosen review period:** 90 calendar days after the related service is marked completed.  
**Operational status:** Policy preference documented; automatic tracking and deletion are not active.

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
| Service Status | Current operational state; use `Completed` only when the service is actually finished |
| Service Completed At (IST) | Exact completion date/time entered by authorised staff |
| Retention Review Due At (IST) | Service completion timestamp plus 90 calendar days |
| Retention Review Status | `Not due`, `Pending owner review`, `Retain — legal/statutory/business reason`, or `Approved for deletion` |

Do not derive the completion date from Drive folder metadata. Do not put customer names, email addresses, document names, private links, or file contents in the Cloudflare legal-hold register.

**Implementation gap:** The currently deployed intake flow records submission details and an operational submission status, but it does not yet capture a verified service-completion timestamp or calculate a 90-day review date. Until a reviewed release adds and verifies those fields, staff must not treat the 90-day period as automatically tracked by the Worker. The current Worker age-band report uses Drive folder creation dates for inventory only; those age bands are not this policy.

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
| Service-completion timestamp captured by Worker | Not implemented/verified |
| 90-day due date calculated from completion | Not implemented/verified |
| Day-90 owner review workflow | Policy defined; operational workflow not automated |
| Legal-hold code path | In review branch; not deployed |
| Automatic deletion | Disabled |

This policy documents the owner's selected 90-day review period. It does not claim that the currently deployed website or Worker enforces that period. Any implementation must be reviewed, tested, and separately deployed before being described as live.
