# DynamicUI — Nuxt layer (`@ariyatech/dynamic-ui`)

Schema-driven forms, server-driven tables, show pages, and the Nuxt panel shell. This
is one of **two repos**: this `nuxt/` layer and the Laravel backend `php/`
(`ariya-tech/dynamic-ui`). They release in **LOCKSTEP** — the two version numbers always
match, and only the tag PREFIX differs (`1.8.2` here, `v1.8.2` there) — and they share
one JSON contract, [`NUXT_INTEGRATION.md`](./NUXT_INTEGRATION.md).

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

- **Encryption follows the key, and removing the key must restore everything** (`wiki/Encryption.md`).
  Anything added for it stays inert with no key: plain requests, cookies, server rendering, no
  extra middleware or payload fields. The env holds only the key; what gets encrypted comes from the
  platform payload. Test with the key on and off, in a real browser, across origins: a preflight
  and SSR both broke it in ways no unit test showed.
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
- **A host app uses the package's `<AppSplash>` and `<DuiSidebar>` — never its own.**
  They are the two components every screen sits inside, and both carry behaviour that is
  invisible until it is missing: the splash honours `config.forceAriyaLogo` (what keeps a
  staging deploy visibly distinct from production) and paints from the `--dui-*` hooks;
  the sidebar persists collapse state per portal, sums a group's badges from its
  children, and consumes `nav` in exactly the shape the backend already sends. When a
  host needs different chrome, that is what the `#header-actions` / `#footer-controls` /
  `#profile-menu` slots are for — not a fork. See `NUXT_INTEGRATION.md` §9.7.
- **The sidebar arrives on the session request** — the profile / `check-login-status`
  call, alongside the user — not a separate `/sidebar` fetch. The nav *is* the
  permission set, so two endpoints can disagree, and the shell cannot paint until it has
  both. `NUXT_INTEGRATION.md` §9.6.
- **A table's row buttons come from an actions column** (`has_action` + the backend's
  `linkAction`), not from a URL on the column. `linkAddress` is a separate feature — a
  cell's own text linking to a related entity, and the `toggle` cell's POST target — so
  don't reach for it to make a row navigable. `NUXT_INTEGRATION.md` §3.3.
- **Declare every bare import in `package.json`.** The package is normally installed as a
  git dependency, which puts it UNDER the host's `node_modules` root — so an undeclared
  import quietly resolves to the host's copy and the gap is invisible. Link it from a
  folder outside the host tree (the ordinary way to develop against an app) and the build
  fails, sometimes in a place that names nothing useful: a missing `@jd1378/tailwindcss-rtl`
  dies inside `tailwind.config.ts`, and a missing `vue-multiselect` dies on a CSS
  `@import`. Two were found this way in 1.10.0. When testing a link, `pnpm install` inside
  this package too; Vite dedupes `vue` across the link, so its duplicate copy is not bundled.
- **The brand hooks are THREE tiers, not two** (`assets/css/_theme.css`): `--dui-*` (the
  tenant's brand or the host's CSS) → `--dui-default-*` (the package's default panel theme)
  → the literal built-in. Anything the PACKAGE paints by default goes in the middle tier.
  Writing it into `--dui-*` puts the plugin's injected `<style>` in a specificity tie with
  every host's own `brand.css`, later in document order, and silently re-colours apps that
  have been branded for years.
- **A server-sent palette must OUT-RANK the host's brand CSS — always.** Hosts brand
  the layer by setting the same `--dui-*` hooks on `:root` (otlub does it from its
  Tailwind config). If the package writes `/api/platform`'s `theme` on `:root` too, the
  two tie on specificity, the host's stylesheet loads later and wins, and a colour an
  admin picks on the ui-settings screen saves, comes back from the API, and never shows
  (1.20.0 fix). So `themeCss()` emits the BRAND tier at `:root:root` (0,2,0); only the
  `--dui-default-*` tier stays at plain `:root`. When the server sends no colours the
  stylesheet is empty and the host's brand applies. Any new server-driven style hook
  (colours, UI theme variables, shell surfaces) follows the same rule: runtime server
  choice > host build-time CSS > package default. Verify on a host that has its own
  brand CSS (otlub), not on a bare app where there is nothing to tie with.
  The brand tier is also emitted as `--dui-platform-*` (present only when the server
  sent a palette): a host whose Tailwind `primary` reads its OWN variable (otlub's
  `--brand`) must default that variable through it, or its classes ignore the server
  entirely. Keep both outputs; see wiki/Theming.md.
- **All seven UI themes are live, and the SERVER picks one** (1.20.0): `uiTheme` on the
  platform payload → `data-dui-ui` on `<html>` → the matching
  `assets/css/themes/_theme-*.css`, each scoped under `:where([data-dui-ui="…"])`
  (`vibrant` also matches no attribute). So a style change to a themed class goes into
  EVERY theme file, or the others silently keep the old look. There is deliberately no
  env var for the theme. Keep the `:where()` — without it a scoped rule out-ranks the
  utilities components layer on top. The class contract is listed in `main.css`.
- **A themed class must be spelled out in source.** Theme rules sit in
  `@layer components`, which Tailwind emits only for class names its content scan
  finds literally — `` `ui-btn--${size}` `` compiled to buttons with no padding in every
  theme. Map dynamic values through a literal table (see `BaseButton`).
- **Watch for JS built-ins on scalars.** `String.prototype.link` exists on every string,
  so `char.link != null` is always true — this once blanked text table cells. Guard
  scalars before any `Object.values()` / action-shape check.
- **A forwarded slot is ALWAYS "provided" — guard it on `$slots`.** Every component that
  passes `#custom` / `#custom-section` down must declare the template conditionally:

      <template v-if="$slots.custom" #custom="slotProps">

  Declared unconditionally, the CHILD sees a slot that renders nothing, and a slot's
  fallback only runs when the slot is *absent* — so the child's fallback becomes
  unreachable. That is exactly how 1.13.0 shipped a custom-component registry that could
  never fire: it compiled, type-checked, and rendered an empty node. Eight forwarding
  sites were affected (form, tab, tabbed form, page, show). Fixed in 1.13.1.
- **A build does not prove a component renders.** The failure above was invisible to
  `nuxt build` and to TypeScript. When a change decides *whether* something is rendered
  — a slot, a `v-if`, a registry lookup — verify with an actual render (an SSR
  `renderToString` of the structure is enough) rather than by reasoning about it.
- **Custom components resolve from a registry, then the slot wins.** `createDynamicUI({
  customComponents })` (1.13.1) is what lets a host stop writing a page file per portal
  just to forward a slot. Order matters in two ways: a host-provided slot takes
  precedence over the registry, and the registry itself must be read LAZILY — layer
  plugins run before host plugins, so anything captured at install time is whatever
  existed before the host could register. Same reason `$dynamicUiHttp` is a lazy read.
  Lookup normalises case and separators, because a name mismatch renders nothing and
  looks identical to a field the schema omitted.
- **`pnpm-workspace.yaml` -> `allowBuilds` must list every dependency that has an
  install script, and only a COLD install can tell you.** pnpm 10+ refuses postinstalls
  by default, and pnpm 11 reads the list from that file, not from `package.json`
  (`pnpm.onlyBuiltDependencies`). With the file missing, a cold install exits 1 with
  `ERR_PNPM_IGNORED_BUILDS` -- which is CI only, because a warm local install is a no-op
  that prints no warning, and `pnpm rebuild <pkg>` bypasses the list by design and
  succeeds on a package the list forbids. So neither of the two obvious local checks can
  confirm an entry. Verify by installing into an empty directory OUTSIDE this tree (pnpm
  walks upward for workspace files, so a subdirectory inherits this config and tests
  nothing). `pnpm ignored-builds` regenerates the list, but needs an installed
  `node_modules` to answer at all. The version matters too: `allowBuilds` is read by pnpm
  >= 10.32 only, which is why `packageManager` pins it and CI prints `pnpm --version`.
- **Match the surrounding style:** dense, explanatory "why" comments on non-obvious code.

## Releasing

Bump `package.json` → `version`, add a dated `CHANGELOG.md` section (Keep a Changelog +
SemVer), commit, then tag **UNPREFIXED** matching `package.json` exactly (`1.1.4`, not
`v1.1.4`). Use the **`release`** skill (`.claude/skills/release/SKILL.md`) for the full
checklist. Commit/tag only when asked.

- **Release in LOCKSTEP with the other repo.** The two version NUMBERS must always
  match; only the tag PREFIX differs (nuxt `1.8.2`, php `v1.8.2`). A change to one half
  means a release of both, even when the other half has no code change — tag it and say
  so in its changelog ("no code changed; version alignment"). Matching numbers are what
  make it unambiguous which pair belongs together, and the alternative is a support
  conversation that starts by working out which two tags a deployment actually has.


Commit trailer: `Co-Authored-By: Claude <model> <noreply@anthropic.com>` — name the model actually doing the work (today: `Claude Opus 5`), not a fixed version.
