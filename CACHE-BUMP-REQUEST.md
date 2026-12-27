# Asset cache refresh request — 27 December 2026

The shared theme stylesheet now includes the site-wide Uiverse-inspired gold action-button treatment, responsive loader styles and supporting form styles. The shared navigation script now includes the JkHuger-inspired globe page loader.

Update all HTML asset references through `scripts/bump-asset-cache.mjs` using the version map:
- `ease-theme-system.css`: `20261227-uiverse-global-ui-v2`
- `ease-nav-search.js`: `nav-search-20261227-globe-loader-v1`

Preserve the three theme modes, inline style ordering, standalone 404 behaviour and all existing asset references. Do not change calculator logic, form submission/routing fields, privacy consent, customer document storage, the AI assistant behaviour or production Worker configuration as part of this cache refresh.
