# Shared asset cache refresh — 31 December 2026

The shared theme stylesheet now includes the accessible Uiverse-style gold action buttons, responsive globe page loader, theme-specific contrast corrections, tablet navigation, and mobile navigation/search layout correction. The shared navigation controller loads the Phase 1 English/Hindi language switch, and the privacy notice explains the device-local language preference.

Update every HTML reference to:
- `ease-theme-system.css?build=20261231-uiverse-tablet-contrast-v2`
- `ease-nav-search.js?build=nav-search-20261231-globe-loader-v2`
- `ease-privacy-consent.js?build=20261231-privacy-choice-language-v3` (loaded by the shared navigation controller)
- `ease-language-switch.js?build=20261231-bilingual-v1` (loaded by the shared navigation controller)

Use `scripts/bump-asset-cache.mjs` and its version map. Preserve the existing privacy/email suppression, 404-page behavior, page-local style ordering, enquiry forms, calculator logic, AI assistant, customer document storage, and production Worker configuration.
