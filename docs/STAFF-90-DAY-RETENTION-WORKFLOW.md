# Staff Guide — Service Completion and 90-Day Document Review

**Status:** Proposed in the open PR; not live until merged, deployed, and verified.  
**Applies to:** The private Google Sheet `Ease Consultancy | Client Enquiry Register`, tab `Client Submissions`.

## What staff must do

1. Open the private Client Enquiry Register using the authorised business Google account.
2. Find the correct customer submission using its Submission Reference. Keep all customer details and Drive links inside the private register.
3. Before processing any uploaded document, confirm the submission has passed the manual security-screening procedure and its folder has been moved out of **Pending Malware Scan - Quarantine** into **Malware Scan Cleared - Ready for Review**. Never open or process a quarantined upload.
4. Use column **V — Service Status** to select the current work state:
   - Received
   - In Progress
   - Awaiting Customer
   - Completed
   - On Hold
   - Cancelled
5. Select **Completed** only after the actual service work is finished.
6. When selecting Completed, enter the actual completion date and time in India Standard Time in **column W — Service Completed At (IST)**. Do not use the upload date, download date, folder creation date, or an estimated date.
7. Check **column X — Retention Review Due At (IST)**. The protected formula calculates 90 calendar days after the date/time in W. Do not edit this formula column.
8. **Column Z — Retention Review Status (Auto)** shows the current review state:
   - `Missing completion date`: V is Completed, but W is blank. Enter the actual completion timestamp.
   - `Not scheduled`: service is not completed, or no completion timestamp is entered.
   - `Not due`: the 90-day review date has not arrived.
   - `Pending owner review`: the 90-day date has arrived and the owner has not recorded a decision.
   - `Retain — next review/note required`: owner selected retention but still needs to enter the next review date and a brief reason/category.
   - `Retain — owner decision`: owner recorded the retention decision and follow-up fields.
   - `Approved — manual action only`: owner approved a deletion candidate for a separate manual process. **No deletion occurs automatically.**

## Owner-only fields

The owner edits columns **Y, AA and AB**. Column **Z** is a system-calculated status field and is protected:

- **Y — Owner Retention Review Decision:** Not reviewed; Retain — statutory/business/legal reason; or Approved for deletion — manual action only.
- **AA — Next Retention Review Date (IST):** required when a record must be retained for a further period.
- **AB — Owner Review Note:** brief, non-sensitive reason/category only. Do not repeat customer names, phone numbers, email addresses, document names, Drive links, or document contents.

Columns X and Z contain system formulas and are protected. The proposed Worker also protects Y, AA and AB so ordinary staff editors cannot alter owner-only decisions or notes.

## Existing submissions

After deployment, the next daily retention run attempts a non-destructive migration of the existing private register. It proceeds only if exactly one matching spreadsheet is found under the approved private Drive root. If there is no matching register or more than one match, the Worker reports the status and does not create a duplicate or overwrite a sheet. A new submission can also trigger the same migration.

Existing rows receive the new columns without being rewritten. The system does not guess historical service-completion dates. Review old records individually. Enter a date only when the actual completion date is known and can be supported. Otherwise leave them unscheduled and ask the owner to review.

## Important safeguards

- The 90-day date is a **review date**, not an automatic deletion date.
- Applicable statutory, tax, accounting, contractual, unresolved-service, complaint, investigation, and legal-hold requirements must be checked before the owner decides to retain or approve any deletion candidate.
- A formal legal hold must also be added to the separate owner-maintained Cloudflare legal-hold register; the sheet decision alone does not replace that control.
- Keep customer documents in the approved private Google Drive location. Do not export the register or documents to personal accounts, public links, GitHub, or chat.
- Do not delete rows, documents, or Drive folders as part of this workflow.
- Automated deletion remains disabled. Any future deletion function requires separate policy approval, a complete legal-hold check, independent backup/restore proof, and a reviewed deletion process.

## Rollout note

This guide describes the proposed workflow in the review branch. It does not mean the production register has already been modified. The Worker must be merged and deployed; the next scheduled retention run or new submission attempts the non-destructive schema migration. The owner must verify the actual private Sheet, review the active legal-hold register, and confirm the calculated due date with a dummy-only row before staff begin using the new columns.
