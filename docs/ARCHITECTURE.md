# Static architecture

Vite builds React, TypeScript and six message sets. Node runs only during development, testing and builds. public-pages.js generates twelve localized HTML documents, a sitemap, robots file, license notices and same-origin OCR resources in ignored .static/. Vite copies these into dist alongside the app. Production uses /tcg-turn-buddy/ with physical directory indexes and canonical trailing slashes. Development uses /. Project robots.txt is informational because only the host root controls crawling. The game uses noindex.

## State

src/game.ts implements the serializable transition function. Callers provide the revision, timestamp and rule mode. The reducer returns the original object on invalid transitions. A separate end-of-turn snapshot survives the bounded 50-frame correction history. Beginning a new personal turn clears the prior snapshot. Board-dependent checks remain educational.

src/storage.ts validates the local envelope and frames with Zod. Version 0 settings acquire missing defaults. Corrupt saves start fresh with a warning. Storage exceptions fall back to memory. A previous-value check and storage event warn about other tabs. This is optimistic detection, not an atomic cross-tab lock. Use one active tab.

## Offline and privacy

Workbox scopes navigation fallback to the game root under the repository path. It precaches the shell, locale messages and guides. A new worker waits until older clients close. Finish play, close all tabs and reopen to update. Settings can indicate a waiting worker. Keep storage migrations compatible with older versions.

Tesseract runs locally with a same-origin worker, embedded WASM variants and six gzipped models. OCR resources are excluded from precaching. Selecting a file accepts JPEG, PNG or WebP up to 10 MB. The local canvas crops live video and scales to a maximum 1500-pixel edge. No photos or extracted text are sent or persisted. Errors leave manual label lookup and play available. Hosting requests can disclose normal network metadata to GitHub. Browser storage is shared across the origin. Avoid storing sensitive information.

## Future providers

src/cards.ts provides printing lookup and translation interfaces with no active adapters. The local dictionary uses localized UI labels only. Before adding a provider, confirm CORS from the Pages origin, availability, terms, attribution, retention and permissions. Verify exact printing, numbering, costs and timing. Require explicit opt-in before sharing any search fields. Never send images or embed credentials in the client. Keyed services require a separately approved service with consent, minimization, budget controls and privacy review. No endpoint is called in this release.
