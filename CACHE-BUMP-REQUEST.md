# Shared asset cache refresh request — 27 December 2026

The Uiverse-wide button treatment, responsive calculator hero, updated form styling and globe loader are ready for release.

After this change reaches `main`, run the existing `scripts/bump-asset-cache.mjs` workflow using the updated version map. Update the shared theme stylesheet URL and add the dedicated `ease-site-loader.css` and `ease-site-loader.js` assets to every HTML page, including the standalone 404 and thank-you pages.

Keep the standalone 404 page independent from the shared theme stylesheet, but do load the separate globe-loader assets there. Preserve existing inline-style ordering and form markup.

Do not change calculator formulas, calculator inputs, document-intake endpoints, Formspree endpoints, form-handler logic, Worker source or production Worker configuration as part of this cache refresh.
