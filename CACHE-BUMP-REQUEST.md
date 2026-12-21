# Asset cache bump request — 21 December 2026

The shared navigation script now removes the retired “About Owner” menu entry from older page headers. Existing HTML pages still reference the previous navigation-script cache key.

On merging this request to `main`, the asset-cache workflow should update all HTML references to the new navigation script key defined in `scripts/bump-asset-cache.mjs`.

Only the `ease-nav-search.js` asset version should change. Existing theme, assistant, document-intake and form-handler asset versions must remain unchanged.

Requested trigger commit message: `chore(cache): publish consistent site navigation [bump-asset-cache]`
