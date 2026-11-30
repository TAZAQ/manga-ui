---
name: release
description: Cut a GitHub release of manga-vfx-ui.
disable-model-invocation: true
---

# Release

Releases are GitHub releases with the `npm pack` tarball attached; there is no npm publish.

1. On a clean, up-to-date `main`: `npm run check && npm run test:pack` green.
2. Pick the bump from commits since the last tag (`git log $(git describe --tags --abbrev=0)..HEAD --oneline`): `fix` → patch, `feat` → minor, breaking → major (minor while `0.x`).
3. `npm version <patch|minor|major> -m "chore(release): %s"` then `git push --follow-tags`.
4. The `release` workflow tests, packs, and creates the release with generated notes. Watch it: `gh run watch -R TAZAQ/manga-vfx-ui-kit $(gh run list -R TAZAQ/manga-vfx-ui-kit -w release -L1 --json databaseId -q '.[0].databaseId')`.

Done when `gh release view -R TAZAQ/manga-vfx-ui-kit` shows the new tag with `manga-vfx-ui-<version>.tgz` attached.
