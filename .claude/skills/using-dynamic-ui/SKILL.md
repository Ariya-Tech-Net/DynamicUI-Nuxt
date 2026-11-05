---
name: using-dynamic-ui
description: How to USE the @ariyatech/dynamic-ui Nuxt layer in a host app — install/extend the layer, provide the HTTP adapter, and render forms, tables, show pages, trees and cards from backend JSON. Use when wiring the layer into an app or asking "how do I render a form/table/show/tree".
---

# Using `@ariyatech/dynamic-ui` (Nuxt layer)

The backend drives the UI: forms, tables and show pages are **pure functions of the JSON
schema** your Laravel backend (`ariya-tech/dynamic-ui`) returns. This layer renders that
JSON. Adding a field/column is a backend change, not a frontend one.

Authoritative docs (read for depth — don't duplicate them):
- **`README.md`** — full setup guide, per-surface usage, public API, theming (§1–§13).
- **`HOW_IT_WORKS.md`** — the mental model: DI context, form pipeline, table pipeline.
- **`NUXT_INTEGRATION.md`** — the exact JSON contract shared with the backend.

## 1. Install & extend (once)

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  extends: ["@ariyatech/dynamic-ui/nuxt"], // the /nuxt entry, NOT the bare name
});
```

Pin a tag when adding the dep: `pnpm add "git+ssh://…/nuxt.git#1.1.4"`. The layer
contributes the alias, the panel stylesheet, the Tailwind `primary` scale, the `Dui*`
shell components, and its plugins. Host config always wins on conflicts.

## 2. Provide the HTTP adapter (once)

Everything the library does reaches your app through an injected context; the one thing
it can't guess is auth. Provide `$dynamicUiHttp` and it's used for every request:

```ts
// app/plugins/dynamic-ui-http.ts
import type { DynamicUiHttp } from "@ariyatech/dynamic-ui";
export default defineNuxtPlugin(() => {
  const dynamicUiHttp: DynamicUiHttp = (url, o = {}) => {
    const { api } = usePanelAPI(o.contentType ?? "application/json");
    return api(url, { method: o.method, body: o.body, query: o.query,
      responseType: o.responseType, headers: o.headers });
  };
  return { provide: { dynamicUiHttp } };
});
```

The library always calls **complete URLs it got from the backend** (`submitLink`,
`deleteLink`, `search_url`, export url) — it has no endpoint catalogue. `t`, `notify`,
`navigate` are wired from `$i18n` / `$toast` / `navigateTo` automatically.

## 3. Render each surface

- **Form** — `<DynamicFormComponent :config-url="…" />` fetches the schema, seeds state,
  validates, serializes (nested bracket names → nested object; multipart when a `File` is
  present), submits to `submitLink`, then navigates. Repeatable containers, `#custom` slot
  for host-rendered fields.
- **Table** — `BaseTable` + `useTableData(seed)` (reactive filters/sort/paging) +
  `new TableColumns(table_data)`. Host watches filters and refetches rows. Row actions:
  `deleteButtonClicked` opens the delete modal; other `emitName`s bubble via
  `@dynamic-emit`. `DynamicCardGrid` is prop-for-prop compatible — swap the tag for cards.
- **Show** — `<DynamicShowComponent :config-url="…" />` renders a read-only detail page
  (tabs + KeyValue / List / Table / Custom sections). Owns its action-form modal, so pass
  `#custom` to it for form fields. Custom sections use `#custom-section` — the host renders
  domain-specific components (charts, timelines, …) switching on `section.component`.
  A table section row may carry a `_row_color` hex to tint its background.
- **Tree** — `<DynamicTreeComponent :schema :rows />` nests flat `parent_id` rows client
  side (serve them UNPAGINATED); search, drag re-order/re-parent, node actions. A
  `has_action` column renders in its declared position.

## 4. Rules when working here

- Every value renders through one cell/field dispatch (`DynamicCell` / `ShowField`), so a
  badge/link/boolean/image looks the same in rows, cards and tree nodes.
- Never interpolate a server value into a style/HTML sink — validate first (see
  `_row_color`'s hex check). See `CLAUDE.md` for the full rule set.
- Import public symbols from `@ariyatech/dynamic-ui` (the `core/index.ts` barrel).
- A host's own `ofetch` client adds `useEncryptionHooks()` after whatever attaches the token, and keeps
  tokens in `useAuthToken()`, so optional encryption works. See `wiki/Encryption.md`.
