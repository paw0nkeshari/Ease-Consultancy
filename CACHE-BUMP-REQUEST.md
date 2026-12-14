# Asset cache bump request — 14 December 2026

The shared browser assistant was corrected for exact tax and compliance fallback routing. The currently published HTML still references the previous cached assistant asset key.

On merging this request to `main`, the asset-cache workflow should update all HTML references to the assistant script. The new key is defined in `scripts/bump-asset-cache.mjs`.

Requested trigger commit message: `chore(cache): publish corrected Self AI fallback [bump-asset-cache]`

No other asset versions should be changed by this request.
