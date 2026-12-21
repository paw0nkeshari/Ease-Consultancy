# Asset cache refresh request — 21 December 2026

The shared primary navigation controller has been expanded to standardise the main menu across legacy page templates. Some clients may still hold the earlier script under the v1 cache key, so both paired assets must receive a fresh v2 key.

Update only these paired browser assets:
- `ease-nav-search.js`
- `heading-search-index.js`

Both assets must use the exact same key: `nav-search-20261221-sitewide-menu-v2`.

Do not change theme stylesheet, assistant, document-intake, form-handler versions, or other page styles as part of this refresh.
