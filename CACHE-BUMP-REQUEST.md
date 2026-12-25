# Asset cache refresh request — 25 December 2026

The SEO, Uiverse-inspired UI and temporary public-email suppression changes have been merged to `main`. Refresh shared browser asset URLs across all HTML pages so clients load the current shared theme stylesheet and navigation assets.

Run the existing `scripts/bump-asset-cache.mjs` workflow without changing its version map or asset contents. The shared theme stylesheet must load with the current version `20261225-email-hide-uiverse-v1`; paired navigation assets must use the current version map already defined in the script.

Preserve the script's existing behaviour for inline style ordering and keep the standalone 404 page independent from the shared theme cascade. Do not change Worker source, production Worker configuration, secrets, document-intake, form-handler or assistant behaviour as part of this cache refresh.
