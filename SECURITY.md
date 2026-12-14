# Security Policy

## Reporting a vulnerability

Please report suspected security issues privately through the official contact page:

https://easeconsultancy.in/contact.html

Do not include customer documents, credentials, access tokens, personal data or live exploit payloads in public issues or ordinary enquiry forms.

A useful report includes the affected URL or component, a concise description, safe reproduction steps and the potential impact. Please do not test against real visitors, access another person's data, submit unsolicited production enquiries, or perform denial-of-service or high-volume testing.

We aim to acknowledge actionable reports within five business days. Remediation and disclosure timing will be coordinated according to impact and practical constraints.

## Scope

This policy covers the public Ease Consultancy website, its client-side code, enquiry and document-intake flows, and the Ease AI Worker.

## Security expectations

- Never commit passwords, API keys, OAuth tokens, private customer records or production secrets.
- Keep server-side credentials in the hosting provider's secret store.
- Treat CORS and request-origin checks as browser controls, not authentication.
- Validate uploaded content on the server and keep customer files in private storage.
- Treat visitor input, retrieved website content and AI output as untrusted.
- Verify current tax and regulatory requirements against official primary sources before acting.

## Maintenance

This policy is reviewed when the reporting channel, hosting design or website data flows change. This document intentionally does not publish internal infrastructure identifiers, secret-binding names, private operational procedures or security-gap inventories.
