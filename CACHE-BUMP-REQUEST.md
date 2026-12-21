# Asset cache bump request — 21 December 2026

The shared navigation controller and heading-search index must use a matching cache key. The navigation controller now removes the retired “About Owner” entry from older page headers.

On merging this request to `main`, update both `ease-nav-search.js` and `heading-search-index.js` references across the existing HTML pages to the matching key defined in `scripts/bump-asset-cache.mjs`.

Do not alter theme stylesheet, assistant, document-intake or form-handler versions or move page styles as part of this navigation cache refresh.

Requested trigger commit message: `chore(cache): publish consistent site navigation [bump-asset-cache]`
