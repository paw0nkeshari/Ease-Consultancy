# Ease Consultancy — Website

Official website: https://easeconsultancy.in

This repository contains the public Ease Consultancy website, its page content, static front-end assets and automated quality checks.

## Website

Ease Consultancy provides accounting, taxation, audit, compliance, finance and business advisory information for individuals and businesses.

The public site is built from HTML, CSS and JavaScript. The repository also includes the public sitemap and the scripts used to validate links, page structure, accessibility and selected customer journeys.

## Privacy and security

- Do not commit API keys, passwords, OAuth credentials, private customer documents or personal data.
- Server-side credentials must remain in the hosting provider's protected secret store.
- Customer document submissions are handled by a separate server-side service and private storage; never place customer files in this repository.
- Treat visitor input and AI-generated content as untrusted. Verify current legal, tax and regulatory requirements against official sources.
- Use the public vulnerability-reporting instructions in SECURITY.md to report suspected security issues privately.

## Quality checks

The GitHub Actions workflows validate JavaScript syntax, security regressions, website links and metadata, the sitemap, AI knowledge-data consistency and selected responsive/accessibility behaviours.

Automated checks do not replace manual browser, assistive-technology, production form-delivery or security reviews. Check the latest workflow results before considering a release complete.

## Contribution and changes

Preserve established page URLs, existing customer-facing functionality, accessible keyboard behaviour and the site's supported visual themes. Review the full impact of a change and test it before merging.

This website provides general information only. It does not guarantee a particular tax, legal, audit, loan, regulatory or government outcome.
