# Server-side Worker

This directory contains the source code for the website's server-side AI and document-intake service.

## Scope

- Processes website requests on the server.
- Calls external AI and storage services using credentials stored in the deployment platform's protected secret store.
- Validates visitor requests and uploaded content before processing.
- Keeps customer documents in private external storage; customer records and uploaded files must never be committed to this repository.

## Security and maintenance

- Do not commit secret values, OAuth tokens, private storage identifiers, customer records or internal deployment instructions.
- Keep server-side credentials in protected runtime configuration.
- Treat browser input, retrieved knowledge and generated responses as untrusted data.
- Run the repository's syntax, regression, secret-scanning and static-analysis workflows before merging changes.
- A source-code change is not a production deployment. Verify the deployed service and a harmless end-to-end test separately.
- File-structure checks are not antivirus scanning. Do not describe uploads as malware-scanned unless an approved scanner is actually operating.
- Confirm data-retention requirements and approved deletion procedures before enabling automated deletion.

This public source directory intentionally omits account identifiers, private endpoints, OAuth configuration, storage namespace names and internal runbooks.
