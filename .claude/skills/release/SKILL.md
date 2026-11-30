---
name: release
description: Cut a GitHub release of vue-manga-ui.
disable-model-invocation: true
---

# Release

A release publishes `vue-manga-ui` to npm (trusted publishing from `.github/workflows/release.yml`: OIDC, no token, provenance attached) and creates a GitHub release with the `npm pack` tarball.

1. On a clean, up-to-date `main`: `npm run check && npm run test:pack` green.
2. Pick the bump from commits since the last tag (`git log $(git describe --tags --abbrev=0)..HEAD --oneline`): `fix` → patch, `feat` → minor, breaking → major (minor while `0.x`).
3. Write `release-notes/v<version>.md` and commit it: a short summary for users in English, then the same in Russian under a spoiler. The workflow refuses a tag without it. Shape (see the existing files):

   ```md
   **One-line headline.**

   - **Area:** what changed for someone using the kit.

   <details>
   <summary>По-русски</summary>

   **Заголовок в одну строку.**

   - **Область:** что изменилось для пользователя кита.

   </details>
   ```

4. `npm version <patch|minor|major> -m "chore(release): %s"` then `git push --follow-tags`.
5. The `release` workflow tests, packs, publishes to npm, then creates the GitHub release: your notes first, then GitHub's generated changelog link. Watch it: `gh run watch -R TAZAQ/manga-ui $(gh run list -R TAZAQ/manga-ui -w release -L1 --json databaseId -q '.[0].databaseId')`.

Done when `npm view vue-manga-ui version` prints the new version and `gh release view -R TAZAQ/manga-ui` shows the tag with `vue-manga-ui-<version>.tgz` attached. A publish that fails with E403/E404 usually means the trusted publisher on npmjs.com no longer matches `TAZAQ` / `manga-ui` / `release.yml`.
