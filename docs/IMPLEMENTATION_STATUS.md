# Static release verification

The release targets https://zaktreister.github.io/tcg-turn-buddy/. See [PR 1](https://github.com/ZakTreister/tcg-turn-buddy/pull/1) and [live deployment checks](https://github.com/ZakTreister/tcg-turn-buddy/actions/workflows/deploy-pages.yml) for the remote result.

## Local evidence

Clean npm ci, lint, strict typecheck, production build, 29 Vitest cases and 27 Chromium tests passed. The retired server suite was replaced by local label and provider isolation tests. The static build is about 21 MB including approximately 20 MB of on-demand OCR resources. Workbox precaches about 560 KiB. Browser testing includes synthetic English OCR, denial and offline handling, scoped worker and manifest, storage recovery, corrections, both rule modes, Checkup, refresh, localized navigation and six model file checks.

Setup, blocked and drawn states, Checkup and waiting were measured in both themes and all six languages at 320×568, 360×640, 390×844, 412×915 and 1440×900. Desktop width is limited to 450px. Short displays, landscape and enlarged text allow internal scrolling. Earlier [layout screenshots](screenshots/) predate the Scan / labels wording.

## Limits and follow-up

- Requests with the Pages origin to api.tcgdex.net and tcgdex.dev returned proxy 403. CORS, uptime, licenses, caching and usage conditions remain unverified. External search, printing matches and full translation are disabled. Local Trainer label translation remains available. No paid fallback.
- The official rules page was also inaccessible. See GAME_RULES.md for the baseline. Verify the current rulebook, have native speakers review terminology, and test real photos, physical iOS and Android devices, screen readers, installation, wake locks and multi-version updates before claiming broader support.
- No analytics, affiliate program, account, card art or image transmission. Review the working name, attribution, third-party licenses, GitHub hosting logs, COPPA and international child privacy requirements with qualified reviewers. No legal clearance or compliance certification is claimed. Keep any commercial or external data feature disabled pending separate review.
