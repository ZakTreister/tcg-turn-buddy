# Architecture

One npm package serves a React/TypeScript SPA and Express API. Vite provides development middleware and a production build. Server-rendered editorial pages share the six locale resources with the app. UI settings and rule mode live outside the game. Native dialogs, logical direction, system fonts and Lucide icons keep the core small.

## State

src/game.ts implements the serializable transition function. Callers provide the revision, timestamp and rule mode. The reducer returns the original object on invalid transitions. A separate end-of-turn snapshot survives the bounded 50-frame correction history. Beginning a new personal turn clears the prior snapshot. Board-dependent checks remain educational.

src/storage.ts validates the local envelope and frames with Zod. Version 0 settings acquire missing defaults. Corrupt saves start fresh with a warning. Storage exceptions fall back to memory. A previous-value check and storage event warn about other tabs. This is optimistic detection, not an atomic cross-tab lock. Use one active tab.

## Network and privacy

The production service worker precaches built assets and local messages. API responses, photos and OCR requests are outside its navigation fallback. New workers wait for clients to close. Settings can indicate a waiting update. Close all tabs after play to activate it. Keep old assets and compatible save readers during rollouts.

Scanner.tsx dynamically loads Tesseract, worker, WASM and language data from the same server. A local canvas scales input to at most 1500 pixels on its longest edge. Upload selection accepts JPEG, PNG and WebP up to 10 MB. Camera preview uses a centered portrait crop. Only confirmed form fields and selected identifiers go to POST /api/cards. No photo endpoint exists.

api.js validates JSON using Zod, requests TCGdex v2 cards or sets and limits candidate enrichment to six details. Selection fetches the exact identifier. Localized text requires matching set and collector number, illustrator, HP, rule structure and numbers. This conservative check can reject genuine localizations. Provider content is rendered as plain text. Fallback translation uses a configured LibreTranslate-compatible HTTPS endpoint and rejects changed number sequences. Card-specific explanations remain limited to category and action guidance.

SQLite stores card responses and translations for 24 hours. The key includes provider version, printing, language and a digest of source text, translator endpoint and model version for machine translations. Searches and images are never cached in SQLite. A single process coalesces in-flight requests. Daily usage is counted before translation to bound failed calls too. Request bodies are limited to 2 KiB and upstream JSON to 2 MB. Each upstream request times out after 6.5 seconds. No cross-origin permissions are granted.
