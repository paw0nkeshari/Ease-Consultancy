# Security Policy

## Scope
This policy applies to the public Ease Consultancy website, its static assets, client-side JavaScript, enquiry forms, and the Cloudflare Worker used by the AI assistant.

## Supported deployment
The supported deployment is the currently maintained production version on the official Ease Consultancy domain. This repository is continuously maintained; version numbers in this policy do not represent separate supported releases.

## Reporting a vulnerability
Please report suspected security issues privately to the website owner through the contact details published at https://easeconsultancy.in/contact.html. Do not publish exploit details, customer information, credentials, or proof-of-concept data in public issues.

Include:
- A concise description and affected URL/component.
- Reproduction steps and impact.
- A safe proof of concept that does not access, alter, or disclose another person's data.
- Your preferred contact method.

Please allow up to five business days for an initial acknowledgement. We will investigate, provide updates where practical, and coordinate a fix and disclosure timeline. We may decline reports that are duplicates, out of scope, or not reproducible; we will explain the decision where possible.

## Scope and safe-harbour expectations
In-scope examples include cross-site scripting, access-control failures, exposed secrets, unsafe form handling, security misconfiguration, and vulnerabilities in the AI Worker that affect this site.

Do not:
- Test against real visitors or submit unsolicited messages to production forms.
- Access, download, modify, or retain personal or confidential data.
- Perform denial-of-service, high-volume scanning, social engineering, or physical testing.
- Publish a vulnerability before coordinating a reasonable remediation window.

Research conducted in good faith, within this policy, and without causing harm is welcome. This policy does not grant permission to violate applicable law or third-party terms.

## Security baseline
- Never commit API keys, tokens, passwords, private customer data, or production secrets.
- Keep the Gemini API key in Cloudflare Worker secret storage; browser code may contain only the public Worker endpoint.
- Validate request origin, method, content type, size, and input on the Worker. CORS is not authentication.
- Keep production dependencies and GitHub Actions permissions minimal and reviewed.
- Do not use production personal data for test submissions.
- Treat AI responses and user-provided content as untrusted; do not present generated regulatory guidance as authoritative professional advice.

## Maintenance
Review this policy whenever the hosting architecture, data flows, or vulnerability-reporting contact changes. Review Worker secrets and access permissions at each release and immediately after suspected exposure.


## Website document-intake controls

The website document-intake form transmits user-selected files through the configured Formspree endpoint. The interface currently limits submissions to 8 files, 8 MB per file and 20 MB combined, with a document-format allowlist. These browser-side checks are usability controls only and can be bypassed by a custom client. Keep Formspree file-upload support and submission storage enabled only on an eligible account, configure Workflow file validation for accepted formats, monitor storage quota, and review/de-register files under the provider's retention controls. Do not store uploaded customer documents in this repository, public website assets, logs or AI knowledge files. The form is for initial enquiry review, not a customer portal or government filing workflow. Verify the connected Formspree plan and one non-sensitive sample-file submission before treating attachment delivery as production-verified.
