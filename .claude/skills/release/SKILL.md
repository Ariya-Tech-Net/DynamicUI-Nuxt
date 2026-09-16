---
name: release
description: Cut a release of the @ariyatech/dynamic-ui Nuxt layer — bump the version, update the changelog, commit, tag (UNPREFIXED), and push. Use when the user asks to "release", "publish", "bump the version", or "push 1.1.x".
---

# Release the Nuxt layer (`@ariyatech/dynamic-ui`)

This layer is distributed **as source** (no build/test step) and releases in
**LOCKSTEP** with the `php/` backend — the version NUMBERS always match. Its tags are **UNPREFIXED** and must match `package.json` → `version`
exactly (`1.1.4`, never `v1.1.4`).

Only run this when the user explicitly asks to release.

## Steps

1. **Pick the version.** SemVer. Fixes → patch, new features → minor. Confirm the target
   (e.g. `1.1.4`) with the user if not stated.

2. **Bump `package.json`.** Set `"version"` to the target.

3. **Update `CHANGELOG.md`.** Add a new `## [<version>] — <YYYY-MM-DD>` section at the top
   (just under the intro/`---`), newest first. Group entries under `### Added` / `### Fixed`
   / `### Changed`. Match the existing house voice: explain the *why*, not just the what. If
   the release changes the shared payload shape, cross-reference the matching `php/` release
   and update `NUXT_INTEGRATION.md`.

4. **Sanity check.** `git status` should show only intended files. There is no build to run;
   optionally eyeball the changed `core/*` diffs.

5. **Commit.** Message `release: <version>` with a short body summarizing the highlights.
   Trailer: `Co-Authored-By: Claude <model> <noreply@anthropic.com>` — name the model actually doing the work (today: `Claude Opus 5`), not a fixed version.

6. **Tag UNPREFIXED and push.**
   ```sh
   git tag <version>            # e.g. 1.1.4  — NO leading v
   git push origin main
   git push origin <version>
   ```


## Release BOTH halves

The two repos ship as a pair: whatever number this half gets, the other half gets the
same one, with its own prefix (nuxt `1.8.2`, php `v1.8.2`). If the other half has no
code change, still bump/tag it and open its changelog entry with "no code changed;
version alignment" — an unexplained tag is worse than a duplicated one.

## Guardrails

- Tag prefix asymmetry is real: **nuxt = `1.1.4`**, **php = `v1.1.4`**. Do not add a `v` here.
- Do not force-move an existing tag; anything installed from it should keep resolving to the
  code it was installed with.
- Never commit or push unless the user asked.
