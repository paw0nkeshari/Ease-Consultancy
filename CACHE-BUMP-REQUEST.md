# Asset cache refresh request — 27 December 2026

The shared theme stylesheet includes the Uiverse.io gold-outline hover interaction for site-wide action buttons. Bump the shared theme stylesheet URL across all HTML pages so browsers load the latest action styling.

This release also adds the responsive Mahbowal-inspired form card and control styling, plus a dedicated JkHuger globe loader. Use the updated `scripts/bump-asset-cache.mjs` workflow and version map to update the shared stylesheet URL and include `ease-site-loader.css` and `ease-site-loader.js` on every HTML page, including the standalone 404 and thank-you pages.

Keep the standalone 404 page independent from the shared theme stylesheet, but load the separate globe-loader assets there. Preserve current three-theme styling, inline style ordering, all existing field markup, validation, form endpoints and submission behaviour.

Do not change calculator formulas, calculator inputs, document-intake endpoints, Formspree endpoints, form-handler logic, privacy consent, AI assistant logic, Worker source or production Worker configuration as part of the cache refresh.
