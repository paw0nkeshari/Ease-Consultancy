# Asset cache refresh request — 27 December 2026

The shared theme stylesheet now includes the Uiverse.io gold-outline hover interaction for site-wide action buttons. Bump the shared theme stylesheet URL on all HTML pages to `20261227-uiverse-gold-buttons-v1` so browsers load the new button treatment.

Use the existing `scripts/bump-asset-cache.mjs` workflow and its updated version map. Preserve the current three-theme styling, inline style ordering, standalone 404 behaviour and all existing asset references. Do not change calculator logic, form handling, privacy consent, the AI assistant or production Worker configuration as part of the cache refresh.
