# @ariyatech/dynamic-ui

Schema‑driven **forms**, server‑driven **tables** and **show** pages for Vue 3,
plus a ready‑made Nuxt panel shell. The library renders complete admin UIs from
JSON your backend returns, and stays decoupled from any app by receiving its host
integrations (HTTP, i18n, toasts, navigation) through **dependency injection**.

- 🧩 **Dynamic forms** — render a full form (inputs, selects, color/toggle/image,
  repeatable containers) from a JSON schema, with validation, file/multipart
  upload, and submit/redirect handled for you.
- 📊 **Dynamic tables** — render a sortable, filterable, paginated, exportable
  table from a JSON `table_data` schema + a rows endpoint.
- 🖥️ **Panel shell** — a collapsible sidebar, language dropdown and dark‑mode
  toggle, wired together by an example layout.
- 🔌 **Zero framework lock‑in in the core** — no Nuxt/router/i18n imports inside
  `core/`; you wire those once via `createDynamicUI(...)`.

## Two tiers

The package is deliberately split, and the boundary is enforced, not aspirational:

| | `core/` | `app/` |
|---|---|---|
| **Contains** | forms, tables, show pages, base inputs, maps | plugins, `Dui*` components, `useDark()`, example layout |
| **Imports** | Vue only — never `#app`, `useRuntimeConfig`, `NuxtLink` | Nuxt freely |
| **Runs in** | any Vue 3 + Vite app, and Nuxt | Nuxt only |
| **Reached via** | the `@ariyatech/dynamic-ui` alias | Nuxt auto‑imports |

Anything host‑specific that `core/` needs (a Google Maps key, the map centre)
arrives through the injected `config` service rather than a framework global.
That is what lets tier 1 run outside Nuxt.

---

## 1. Install

### As a Nuxt layer (the normal path)

Add the package over SSH, then extend it by name. Pin a **tag**, so upgrades are
deliberate:

```bash
pnpm add "git+ssh://git@gitlab.com/ariya-projects/dynamicui/nuxt.git#1.0.0"
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  extends: ["@ariyatech/dynamic-ui/nuxt"],
});
```

> Extend **`@ariyatech/dynamic-ui/nuxt`**, not the bare name. `exports["."]`
> resolves to `core/index.ts` so `import { … } from "@ariyatech/dynamic-ui"`
> works in your app code; that file re-exports `.vue` SFCs, which jiti cannot
> load while reading a layer's config. Extending the bare name therefore fails
> with `Unknown file extension ".vue"`. `exports["./nuxt"]` is the layer entry.

That single line contributes the `@ariyatech/dynamic-ui` alias, the panel
stylesheet, the Tailwind `primary` scale + safelist, the `Dui*` components,
`useDark()`, and the four plugins (dynamic‑ui, toastify, i18n‑init, loading‑bar).
Nuxt deep‑merges layer config into yours, and **the host always wins on
conflicts** — so you can override any of it.

> **Why SSH and not `extends: ["gitlab:ariya-projects/dynamicui/nuxt"]`?** That
> shorthand goes through giget, which downloads a tarball over the GitLab HTTPS
> API. The repo is private, so it would need a `GIGET_AUTH` token in every
> developer's shell and every CI job. Installing as a git dependency reuses the
> SSH key you already have, records the resolved commit in `pnpm-lock.yaml`, and
> — unlike giget — installs the layer's own dependencies (`vue3-toastify`).

### Peer dependencies

```
nuxt@^4  vue@^3.4  lucide-vue-next  @nuxtjs/tailwindcss  @jd1378/tailwindcss-rtl
@nuxtjs/i18n   # optional — required by DuiSidebar + DuiLangDropdown
```

`BaseSelect`/`BaseToggle` reference `vue-multiselect` and `@vueform/toggle` class
names; import their stylesheets once in the host if you use those inputs:

```ts
import "vue-multiselect/dist/vue-multiselect.css";
import "@vueform/toggle/themes/default.css";
```

### In a plain Vue 3 app

Import from `core/` directly and install the plugin yourself (see §2). You get the
forms/tables/show components; the `Dui*` shell and the plugins are Nuxt‑only.

---

## 2. Configure

### Nuxt — supply your HTTP client

The layer already installs the plugin for you. The one thing it cannot know is how
your app authenticates, so provide an adapter and it will be used for every
request:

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

The layer resolves `$dynamicUiHttp` lazily on each request, so plugin ordering
doesn't matter (layer plugins run *before* the host's). Omit it entirely and the
library falls back to plain `$fetch` against
`runtimeConfig.public.dynamicUi.apiBase` — enough for public, unauthenticated
forms.

Everything else the layer wires from what it finds: `$i18n` for `t`, `$toast` for
`notify`, `navigateTo`/`useRouter` for navigation, and
`runtimeConfig.public.dynamicUi` for `config`:

```ts
// nuxt.config.ts — override any of these
runtimeConfig: {
  public: {
    dynamicUi: {
      apiBase: "",           // fallback $fetch base URL
      googleMapsApiKey: "",  // empty → the keyless Leaflet/OSM map components
      mapQuery: "33.5,36.2", // default map centre, "lat,lng"
    },
  },
},
```

> These default from `NUXT_PUBLIC_DYNAMIC_UI_API_BASE`,
> `NUXT_PUBLIC_GOOGLE_MAPS_API_KEY` and `NUXT_PUBLIC_MAP_QUERY` at build time. To
> override a *built* app at runtime, use the nested form:
> `NUXT_PUBLIC_DYNAMIC_UI_GOOGLE_MAPS_API_KEY`.

### Plain Vue 3 (`main.ts`)

Outside Nuxt there is no layer, so install the plugin yourself. **Only `http` is
required.**

```ts
import { createApp } from "vue";
import axios from "axios";
import { createDynamicUI } from "@ariyatech/dynamic-ui";
import App from "./App.vue";

const app = createApp(App);

app.use(
  createDynamicUI({
    // REQUIRED — one async function the library calls for every request.
    http: async (url, o = {}) => {
      const res = await axios.request({
        url,
        method: o.method ?? "GET",
        data: o.body,
        params: o.query,
        responseType: o.responseType === "blob" ? "blob" : "json",
        headers: {
          ...(o.contentType && o.contentType !== "multipart/form-data"
            ? { "Content-Type": o.contentType }
            : {}),
          ...o.headers,
        },
      });
      return res.data; // the library consumes the parsed body
    },

    // OPTIONAL — all have sane defaults.
    config: { googleMapsApiKey: "…", mapQuery: "33.5,36.2" }, // read by the map components
    t: (key) => myI18n.global.t(key),                 // i18n; falls back to built-in EN
    notify: { success: toast.success, error: toast.error },
    navigate: (to) => router.push(to),
    navigateBack: () => router.back(),
    loadLocaleMessages: (code) => myI18n.loadLocaleMessages(code),
    formatDate: (iso) => new Date(iso).toLocaleDateString(),
  }),
);

app.mount("#app");
```

### The panel shell (Nuxt only)

Three components are auto‑imported by the layer — no `import` statement needed:

| Component | Purpose |
|---|---|
| `<DuiSidebar>` | collapsible app shell: mobile drawer, desktop icon rail, profile popup |
| `<DuiLangDropdown>` | locale switcher; writes the `i18n_locale` cookie |
| `<DuiDarkModeToggle>` | flips `useDark()`; writes the `theme` cookie |

`app/layouts/dynamic-panel.vue` wires all three together and is registered as the
`dynamic-panel` layout, so you can point a route at it to check the layer is
installed. For a real panel, **copy it into your own `app/layouts/`** and edit the
nav + user blocks — a host layout of the same name shadows the layer's.

The host owns the `<html class="dark">` binding, because the layer must not fight
your root component for it:

```ts
// app.vue
const { isDark } = useDark();
useHead({ htmlAttrs: { class: computed(() => (isDark.value ? "dark" : "")) } });
```

### The services contract

| Service | Required | Default if omitted | Used for |
|---|---|---|---|
| `http(url, opts?)` | ✅ | — | every request (form schema, submit, select search, export, delete) |
| `config` | – | `{}` | `googleMapsApiKey`, `mapQuery` for the map components |
| `t(key, fallback?)` | – | built‑in EN dictionary → key | button/label strings |
| `notify.{success,error}` | – | no‑op | submit/delete result toasts |
| `navigate(to)` | – | `window.location.assign` | redirect after submit, row links |
| `navigateBack()` | – | `history.back()` | the form's "Back" button |
| `loadLocaleMessages(code)` | – | no‑op | `LanguagesTapSelector` lazy locale load |
| `formatDate(iso)` | – | `toLocaleDateString()` | `date` table cells |

`http` options: `{ method?, body?, query?, headers?, responseType?: 'json'|'blob', contentType?: string }`.
The library always passes **full/relative URLs it was handed** — it never needs
your endpoint catalogue.

---

## 3. Dynamic forms

```vue
<script setup lang="ts">
import { onMounted } from "vue";
import { DynamicFormComponent, useDynamicForm } from "@ariyatech/dynamic-ui";

const form = useDynamicForm();
onMounted(() => form.fetchFormConfig("/admin/platform-settings/form"));
</script>

<template>
  <DynamicFormComponent
    v-if="!form.formState.value.isLoading"
    :dynamic-form="form"
    submit-button-text="Save"
    :show-cancel-button="false" />
</template>
```

That's it — `useDynamicForm`:
1. `fetchFormConfig(url)` GETs the schema (`{ data: IDynamicFormData }`) and seeds
   reactive `formState.formData`.
2. The component renders inputs/containers from `schema.inputs`.
3. On submit it validates, converts bracket keys to nested objects, and POSTs to
   `schema.submitLink`. **If any field holds a `File`, it is sent as
   `multipart/form-data`** (with `_method` spoofing for PUT/PATCH). On success it
   calls `notify.success(message)` then `navigate(schema.redirectTo)`.

### Form schema (returned by your backend)

```jsonc
{
  "data": {
    "formTitle": "Create variety",
    "submitLink": "https://api.example.test/admin/varieties",
    "formMethod": "POST",
    "redirectTo": "/varieties",
    "actionButtonTitle": "Create variety",
    "cancelButtonTitle": null,
    "inputs": [
      { "id": "name_translations[en]", "name": "name_translations[en]",
        "label": "Name en", "type": "string", "colSpan": 1, "required": true },

      { "id": "type", "name": "type", "label": "Type", "type": "select",
        "required": true,
        "allowedValues": { "type": "static",
          "options": [{ "value": "NORMAL", "text": "Normal", "selectedValue": "NORMAL" }] } },

      { "id": "logo", "name": "files[branding][logo]", "label": "Logo", "type": "file" },

      // Repeatable group → submits values[0][…], values[1][…], …
      { "type": "container", "name": "values", "label": "Allowed values",
        "repeatable": true, "groupLabel": "Value", "defaultExpanded": true,
        "inputs": [
          { "type": "container", "name": "values[0]", "inputs": [
            { "id": "v0", "name": "values[0][value_translations][en]",
              "label": "Value en", "type": "string", "required": true },
            { "id": "s0", "name": "values[0][is_shown]", "label": "Shown", "type": "boolean" }
          ] }
        ] }
    ]
  }
}
```

Input `type`s: `string | number | email | password | tel | url | textarea | select |
multi-select | file | image | color | boolean | date | datetime-local`.
A `select`/`multi-select` may use static `options` or remote search via
`allowedValues.search_url` (the library calls `http(search_url, { query: { keyword } })`).

---

## 4. Dynamic tables

```vue
<script setup lang="ts">
import { ref, onMounted, watch } from "vue";
import { BaseTable, useTableData, TableColumns } from "@ariyatech/dynamic-ui";
import type { ITableColumns, TableData } from "@ariyatech/dynamic-ui";

const columns = ref<ITableColumns>();
const tableData = ref<TableData>();
const rows = ref<Record<string, any>>({});
const loading = ref(true);
const filterOpen = ref(false);

async function fetchRows() {
  const res = await myApi("/admin/products", {
    query: { filters: JSON.stringify(tableData.value!.filters.tableFilters), ...tableData.value!.filters },
  });
  rows.value = res.products.data;
  tableData.value!.totalItems = res.products.total;
  tableData.value!.totalPages = res.products.last_page;
}

onMounted(async () => {
  const meta = await myApi("/admin/products/table-data");   // schema
  columns.value = new TableColumns(meta.table_data);
  tableData.value = useTableData({
    sortColumn: columns.value.defaultSort?.column,
    sortDirection: columns.value.defaultSort?.direction,
    perPage: columns.value.perPage,
  });
  await fetchRows();
  watch(() => tableData.value!.filters, fetchRows, { deep: true }); // re-fetch on sort/filter/page
  loading.value = false;
});
</script>

<template>
  <button @click="filterOpen = true">Filter</button>
  <BaseTable
    :table-columns="columns"
    :table-data="tableData"
    :table-content="rows"
    :loading="loading"
    :is-filter-modal-open="filterOpen"
    @close-filter-modal="filterOpen = false"
    @dynamic-emit="onRowAction" />   <!-- row action buttons that carry an emitName -->
</template>
```

`BaseTable` renders headers (with sort toggles), rows via `DynamicTableRow`
(driven by each column's `display_type`), the paginator, the filter modal, and a
built‑in delete confirmation (a column action with `emitName: "deleteButtonClicked"`
opens it and DELETEs `action.link`). Sorting/paging/filtering mutate
`tableData.filters`; your `watch` re‑fetches.

**Rows: schema vs. custom** — pass `:table-content` to auto‑render rows from the
schema, **or** omit it and provide a `#rows` slot to render your own `<tr>`s.

### Table schema (`table_data`)

```jsonc
{
  "table_data": {
    "perPage": 20, "searchable": true, "enableExport": true,
    "defaultSort": { "column": "created_at", "direction": "desc" },
    "columns": [
      { "search_key": "name", "display_key": "name", "display_name": "Name",
        "type": "string", "display_type": "string",
        "sortable": true, "searchable": true, "show_in_table": true,
        "has_action": false, "image_key": "",
        "allowedSearchMethods": ["contains", "equals"] },

      { "search_key": "is_active", "display_key": "is_active", "display_name": "Active",
        "type": "select", "display_type": "boolean", "sortable": false,
        "searchable": true, "show_in_table": true, "has_action": false, "image_key": "",
        "allowedSearchMethods": ["equals"],
        "allowed_values": { "type": "static",
          "options": [{ "value": 1, "text": "Yes" }, { "value": 0, "text": "No" }] } },

      { "search_key": "actions", "display_key": "actions", "display_name": "",
        "type": "string", "display_type": "actions", "sortable": false,
        "searchable": false, "show_in_table": true, "has_action": true, "image_key": "",
        "allowedSearchMethods": [] }
    ]
  }
}
```

`display_type`: `string | link | badge | boolean | number | color | date | actions`.
Export downloads `GET <exportUrl>` as a blob via `useTableExport().downloadExport`.

---

## 5. Public API

**Plugin / DI:** `createDynamicUI`, `useDynamicUi`, `DYNAMIC_UI_KEY`, and types
`DynamicUiServices`, `DynamicUiContext`, `DynamicUiHttp`, `DynamicUiHttpOptions`,
`DynamicUiNotifier`.

**Form components:** `DynamicFormComponent`, `DynamicFormContainer`,
`DynamicFormInput`, `BaseInput`, `BaseSelect`, `BaseToggle`, `BaseColorSelector`,
`BaseImageInput`, `BaseButton`, `BaseRecaptcha`, `FormPageTopButtons`,
`LanguagesTapSelector`.

**Table components:** `BaseTable`, `BasePaginator`, `BaseFilters`,
`DynamicTableRow`, `TableFilterModal`, `DynamicDeleteModal`.

**Base components:** `BaseBadge`, `BaseErrorMessage`, `BaseModal`, `LucideIcon`.

**Map components:** `MapPicker`, `MapView`, `MapPickerFree`.

**Composables:** `useDynamicForm`, `useTableData`, `useTableExport`,
`useFormDataConverter`, `useInputValidator`, `useModal`.

**Utils:** `extractLaravelErrors`, `formatDate`, and the loading-bar counter
`apiPending` + `startApiLoad()` / `endApiLoad()` (increment from your HTTP layer,
watch `apiPending` to drive a top progress bar).

**Types:** everything in `IDynamicForm` (incl. `SelectInputOption`, `isContainer`)
and `SearchableTable` (incl. `TableColumns`, `TableColumn`, `ITableColumns`).

### `useDynamicForm()` returns
`dynamicFormData`, `formState` (`{ formData, errors, isLoading, isSubmitting }`),
`fetchFormConfig(url)`, `submitForm()`, `validateForm()`, `setErrors(e)`,
`initializeFormData(schema)`.

### `useFormDataConverter()` returns
`convertToNested`, `convertToFlat`, `convertToNestedDeep`, `containsFile(data)`,
`toFormData(data)` (nested→`FormData` with bracket notation, `File`s as files).

### `useTableData(seed)` → `{ totalPages, totalItems, filters }`
`filters = { per_page, current_page, sort_column, sort_direction, tableFilters[] }`.

---

## 6. Notable components for standalone use

- `LanguagesTapSelector` now takes a **`languages` prop** (it no longer reads any
  auth store): `<LanguagesTapSelector v-model="lang" :languages="available" />`.
- `FormPageTopButtons` emits `submitButtonClicked` and uses `navigateBack()` for Back.
- `PageTitle` (the export/filter header) is **app‑specific** and intentionally
  stays in the host app; it consumes `useTableExport` + `BaseButton` from here.
- `BaseRecaptcha` — framework‑agnostic Google **reCAPTCHA v2** widget. Pass the
  public `siteKey`; it loads the reCAPTCHA script once, renders the checkbox, and
  `v-model`s the verification token (empty string until solved / on expiry).
  Optional `theme` (`light|dark`), `size` (`normal|compact`), `locale`. Exposes a
  `reset()` method (call it after a failed submit). **The backend must verify the
  token with Google** — send it as the standard `g-recaptcha-response` field.

  ```vue
  <BaseRecaptcha
    ref="recaptchaRef"
    v-model="token"
    :site-key="siteKey"
    :locale="lang" />
  ```

- **Map components** — `MapPicker` / `MapView` use the Google Maps JS API
  (host must supply `config.googleMapsApiKey`, which the Nuxt layer sources from
  `runtimeConfig.public.dynamicUi.googleMapsApiKey`); `MapPickerFree` is the
  keyless **Leaflet/OpenStreetMap** fallback, loaded from CDN via `useLeaflet`.
  The two pickers share a `{ lat, lng } | null` `v-model`; `MapView` is the
  read-only tracker (`store` / `destination` / live `driver` pins).

  ```vue
  <!-- pick a point: Google when keyed, free OSM otherwise -->
  <MapPicker v-if="hasKey" v-model="point" height="240px" />
  <MapPickerFree v-else v-model="point" height="240px" />
  ```

---

## 7. Theming

Components use Tailwind utilities plus a set of component classes — `ui-input`,
`ui-input--error`, `ui-btn`, `ui-btn--primary|secondary|danger|success`,
`ui-page-title`, `table-header`, `card` — all defined in
[`assets/css/`](./assets/css). The layer registers that sheet as
`tailwindcss.cssPath`, so **a Nuxt consumer gets it for free**; don't set
`cssPath` in your own `nuxt.config` or you'll shadow it. If you need your own
entry sheet, `@import` this one from it.

Swap the look by changing which theme file `assets/css/main.css` imports —
`themes/_theme-soft.css`, `_theme-vibrant.css` (default) or `_theme-minimal.css`.
Each redefines the same class contract.

Accents come from the Tailwind `primary` scale (`bg-primary`, `text-primary`,
`primary-dark`, …), declared in [`tailwind.config.ts`](./tailwind.config.ts) and
driven by the `--c-primary*` CSS variables in `assets/css/_theme.css`. They are
RGB channel triplets, so opacity modifiers (`bg-primary/10`) keep working, and
`_theme.css` can serve a darker, legible tone in light mode and the luminous brand
tone in dark mode without touching a single utility class. **To rebrand, override
those three variables in your own CSS** — no Tailwind config change needed.

`@nuxtjs/tailwindcss` discovers a `tailwind.config.*` in every layer and merges
them, host last. So you inherit the `primary` scale, the runtime safelist,
`darkMode: "class"` and the `tailwindcss-rtl` plugin automatically. Two gotchas:

- Merged `plugins` and `safelist` arrays are **concatenated, not overridden** —
  re‑declaring `tailwindcss-rtl` in your config registers it twice.
- Your `content` globs don't need to cover `dynamic-ui/`; the layer declares its
  own (absolute) globs.

---

## 8. Releasing and updating

The package is a **Nuxt layer distributed from git** — there is no build step. Nuxt
compiles the `.vue`/`.ts` sources in place, which is why a fix can ship as a tag
rather than a publish pipeline.

**To cut a release** in the `dynamic-ui` repo:

```bash
# bump "version" in package.json, commit, then:
git tag 1.1.0 && git push origin main --tags
```

Tags are **unprefixed** and match `package.json` → `version` exactly (`1.0.0`,
not `v1.0.0`), so the pinned ref and the installed version always read the same.

**To upgrade a consumer**, move the pinned ref and re-prepare:

```bash
pnpm add "git+ssh://git@gitlab.com/ariya-projects/dynamicui/nuxt.git#1.1.0"
pnpm nuxt prepare
```

Pin a **tag**, never a branch: `#main` re-resolves on every fresh install, so two
developers can silently build different code. pnpm records the resolved commit in
`pnpm-lock.yaml` either way, but a moving ref makes `pnpm update` non-obvious.

Only the paths in `package.json` → `files` are packed into a consumer's
`node_modules`. If you add a top-level directory to the layer, add it there too or
it will silently be missing downstream.

**To develop the library against a live app**, point `extends` at a local path.
Edits hot-reload as if the files were in the app:

```ts
extends: ["../dynamic-ui"],   // or "./dynamic-ui" while it is vendored in-repo
```

### What is safe to change

`core/` is the public API surface — its exports are imported by path
(`@ariyatech/dynamic-ui/composables/useDynamicForm`), so **moving a file is a
breaking change** even if `index.ts` still re-exports it. The `app/` tier is
additive: new `Dui*` components and plugins reach consumers on upgrade without
any config change, which also means a rename there breaks their templates.

Two rules keep the tiers honest, and both are cheap to check in review:

```bash
# core/ must never import a framework
grep -rE "useRuntimeConfig|NuxtLink|from ['\"]#" core/

# core/ must import what it uses — no reliance on Nuxt auto-imports
grep -rLE "from ['\"]vue['\"]" $(grep -rlE "\b(ref|computed|watch)\s*\(" core/)
```

---

See [`HOW_IT_WORKS.md`](./HOW_IT_WORKS.md) for the architecture and
[`NUXT_INTEGRATION.md`](./NUXT_INTEGRATION.md) for the exact JSON contract the
backend must emit.
