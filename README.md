# TCG Turn Buddy

**[Open TCG Turn Buddy on GitHub Pages](https://zaktreister.github.io/tcg-turn-buddy/)** · [Deployment status](https://github.com/ZakTreister/tcg-turn-buddy/actions/workflows/deploy-pages.yml)

A free, unofficial companion for students playing the physical Pokémon Trading Card Game. Record physical moves, follow Checkup reminders and learn Trainer categories. The tool cannot see the board or decide legality. No account, ads, paid service or runtime server.

Play in English, Hebrew, Spanish, French, German or Brazilian Portuguese. The root opens or resumes play. [Read the guide](https://zaktreister.github.io/tcg-turn-buddy/en/) or [review privacy](https://zaktreister.github.io/tcg-turn-buddy/en/privacy/).

Game state stays in this browser. After a successful online load and worker installation, the core works offline. Photos stay local. Camera access needs HTTPS or localhost. OCR downloads its engine and language files on demand. The label dictionary translates the four Trainer types. Online card identification, full rules translation and AI are disabled.

## Develop and test

Install Node 24 with npm. Run from the repository root.

```sh
npm ci
npm run dev
```

Development opens at http://localhost:3000/ and uses root-relative navigation. Use a separate port for the production preview.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:e2e
npm start
```

The browser suite starts its own static preview on port 4173. Stop a running preview before testing. Open http://localhost:4173/tcg-turn-buddy/ for manual testing after npm start. The output directory dist is the complete site. No environment variables or keys are required.

[Workflow](docs/SPECIFICATION.md) · [Rules](docs/GAME_RULES.md) · [Architecture](docs/ARCHITECTURE.md) · [Deployment and rollback](docs/DEPLOYMENT.md) · [Verification and limitations](docs/IMPLEMENTATION_STATUS.md)
