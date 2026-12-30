# Shared theme stylesheet cache refresh — 31 December 2026

The shared theme stylesheet has been updated with tablet-width quick-action wrapping and a reduced-motion override, alongside the theme-specific Uiverse button contrast correction. Bump the shared stylesheet URL across all HTML pages to `20261231-uiverse-tablet-contrast-v2`.

Use `scripts/bump-asset-cache.mjs` and its version map. Preserve the current three-theme styling, page-local style ordering, standalone 404 behaviour, and all existing asset references. Do not change calculator logic, form handling, privacy consent, the AI assistant, customer document storage, or the production Worker configuration.
