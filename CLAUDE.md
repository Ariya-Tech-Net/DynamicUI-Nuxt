# DynamicUI — Nuxt layer (`@ariyatech/dynamic-ui`)

Schema-driven forms, server-driven tables, show pages, and the Nuxt panel shell. This
is one of **two independent repos**: this `nuxt/` layer and the Laravel backend
`php/` (`ariya-tech/dynamic-ui`). They version separately and share one JSON contract,
[`NUXT_INTEGRATION.md`](./NUXT_INTEGRATION.md).

## How this package is consumed

- **Distributed as source — there is NO build, bundle, or test step.** Consumers import
  the raw files directly; the `package.json` `exports` map points at source
  (`"." : "./core/index.ts"`). Add a feature by editing `core/*` and re-exporting the
  public symbol from `core/index.ts`. Do not add a build/compile/test pipeline.
- **Nothing under `core/` may import a framework specifier** (`#app`, `#imports`,
  `useRuntimeConfig`, `NuxtLink`, …) — that is what keeps `core/` usable from a plain
  Vue/Vite app. Host-specific values arrive through `createDynamicUI()`; the Nuxt wiring
  lives in `app/`.
- You cannot "run the app" from this repo alone. Verify logic with a small Node repro or
  by reading the source and its callers.

## Always-follow rules

- **Keep the shared contract in sync.** If a change alters the payload shape the frontend
  reads / the backend emits, update `NUXT_INTEGRATION.md` and note it in `CHANGELOG.md`
  (and flag the matching `php/` change).
- **Never interpolate a server value straight into a `style`/HTML sink.** Validate first —
  e.g. hex colours against `/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/` — because the payload
  is JSON a client can put anything into. The `_row_color` row tint follows this, as do
  `backgroundStyle()`, `iconImageSrc()` and `sanitizeHtml()` (the `v-html` guard for an
  `html` dynamic page, §10). Route a new sink through one of those rather than a fresh
  regex; `src` validation in particular lives in `iconImageSrc()` only, so the
  `//evil.host` rule can't drift.
- **Only the `vibrant` theme is active** (the sole import in `assets/css/main.css`). Don't
  assume other theme files apply.
- **Watch for JS built-ins on scalars.** `String.prototype.link` exists on every string,
  so `char.link != null` is always true — this once blanked text table cells. Guard
  scalars before any `Object.values()` / action-shape check.
- **Match the surrounding style:** dense, explanatory "why" comments on non-obvious code.

## Releasing

Bump `package.json` → `version`, add a dated `CHANGELOG.md` section (Keep a Changelog +
SemVer), commit, then tag **UNPREFIXED** matching `package.json` exactly (`1.1.4`, not
`v1.1.4`). Use the **`release`** skill (`.claude/skills/release/SKILL.md`) for the full
checklist. Commit/tag only when asked.

Commit trailer: `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`
