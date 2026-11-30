---
name: release
description: Cut a GitHub release of vue-manga-ui.
disable-model-invocation: true
---

# Release

Releases are GitHub releases with the `npm pack` tarball attached; there is no npm publish.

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
5. The `release` workflow tests, packs, and creates the release: your notes first, then GitHub's generated changelog link. Watch it: `gh run watch -R TAZAQ/manga-ui $(gh run list -R TAZAQ/manga-ui -w release -L1 --json databaseId -q '.[0].databaseId')`.

Done when `gh release view -R TAZAQ/manga-ui` shows the new tag with `vue-manga-ui-<version>.tgz` attached.
