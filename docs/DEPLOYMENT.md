# GitHub Pages

Production is https://zaktreister.github.io/tcg-turn-buddy/ with GitHub Actions selected in [Settings → Pages](https://github.com/ZakTreister/tcg-turn-buddy/settings/pages). No database, runtime API, external host or repository secrets are required.

Pull requests run validation. Each push to main or manual [Deploy Pages](https://github.com/ZakTreister/tcg-turn-buddy/actions/workflows/deploy-pages.yml) run on main starts a serialized release. Node 24 installs the lockfile with npm ci. Lint, typecheck, Vitest, Vite and production Chromium tests must pass before the official Pages artifact upload. Only the deployment job has pages write and OIDC permissions. It uses the github-pages environment. The summary links to the site.

The verification job checks revision.txt against the triggering commit and runs browser checks on the public URL. Check all three jobs. A failed post-deploy check can mean a published version needs repair. Inspect the browser error, asset URLs, Pages status and manifest scope before retrying. Run PAGES_LIVE=1 npm run test:e2e -- --grep 'Pages smoke' from a network that permits github.io to repeat the smoke test.

## Rollback

Revert the faulty change through a reviewed PR to main. For a merge commit use git revert -m 1 MERGE_SHA on a new branch. Keep the deployment workflow and save-format readers compatible with existing clients. For the initial release without an earlier static build, use Pages settings to unpublish if necessary. Verify the new revision and check the public site after deployment. Close all tabs after play to activate an updated service worker. Clearing site data erases saves.
