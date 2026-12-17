# TCG Turn Buddy

An unofficial, local-first companion for students playing the physical Pokémon Trading Card Game. Tap to log moves after playing them. The app cannot see the board or decide legality. No accounts, ads or opponent connection.

## Develop

Use Node.js 24 and npm. From the repository root run

```sh
npm ci
npm run dev
```

Open the local server on port 3000. The root opens setup or resumes a game. Public guides are at /en, /he, /es, /fr, /de and /pt-BR. Append /privacy for privacy information. Camera and wake lock require localhost or HTTPS. No credentials needed for play. Card search needs network access to TCGdex. Machine translation is opt-in on the server.

## Validate

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:e2e
```

Playwright launches the production server on 4173, using system Chromium on Linux when available outside CI. Screenshots go to test-results. Use npm start after building to run production on port 3000. Service workers are enabled in production. Use separate origins for development and production during testing.

[Specification](docs/SPECIFICATION.md) · [Rules](docs/GAME_RULES.md) · [Architecture](docs/ARCHITECTURE.md) · [Deployment](docs/DEPLOYMENT.md) · [Validation and release blockers](docs/IMPLEMENTATION_STATUS.md)
