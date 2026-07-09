# How dynamic-ui works

This document explains the internals: the dependency‑injection layer, the form
pipeline, the table pipeline, and the design rules that keep the library
framework‑agnostic.

---

## 1. The big picture

```
        ┌─────────────────────────── host app (Vue 3 / Nuxt) ───────────────────────────┐
        │  createDynamicUI({ http, t, notify, navigate, ... })   ← you wire this ONCE     │
        │            │ app.provide(DYNAMIC_UI_KEY, resolvedContext)                        │
        └────────────┼──────────────────────────────────────────────────────────────────┘
                     │  inject(DYNAMIC_UI_KEY)
        ┌────────────▼───────────────── dynamic-ui (no framework imports) ───────────────┐
        │  useDynamicUi() → { http, tr, notify, navigate, navigateBack, formatDate, ... } │
        │                                                                                 │
        │  Forms:  useDynamicForm ──uses──> http / notify / navigate                      │
        │  Tables: BaseTable ──uses──> useTableExport(http), DynamicDeleteModal(http)     │
        │  Inputs: BaseSelect(http), BaseImageInput(tr), ...                              │
        └─────────────────────────────────────────────────────────────────────────────┘
```

The library never imports `useApi`, `useI18n`, `navigateTo`, `vue-router`, or
`#imports`. It only knows about an injected **context object**. The host adapts
its own stack to that contract in one place.

---

## 2. The injection layer (`context.ts`)

Three pieces:

1. **`DynamicUiServices`** — the contract the host implements. Only `http` is
   required; everything else is optional.
2. **`createDynamicUI(services)`** — returns a Vue plugin. On `install(app)` it
   builds a *resolved* `DynamicUiContext` (applying defaults + a `tr()` helper)
   and calls `app.provide(DYNAMIC_UI_KEY, ctx)`.
3. **`useDynamicUi()`** — `inject(DYNAMIC_UI_KEY)`; throws a clear error if the
   plugin was never installed. Every component/composable calls this to reach the
   host services.

### Why `provide`/`inject` (not props, not globals)
- **No prop drilling** through the deep form/table/modal trees.
- **No module‑level singleton**, so SSR and multiple app instances stay isolated.
- **Tree‑scoped**: a subtree could even be given a different `http`.

### Defaults & the `tr()` resolver
`buildContext()` fills optional services:
- `notify` → no‑ops, `navigate` → `window.location.assign`, `navigateBack` →
  `history.back()`, `formatDate` → `toLocaleDateString()`, `loadLocaleMessages` → no‑op.
- `tr(key, fallback?)` resolves in order: **host `t(key)`** → if it returns the
  key unchanged (missing translation) or nothing → **built‑in EN dictionary** →
  **explicit fallback** → the key itself. So the UI is always readable even with
  no i18n configured. Components use the alias `const { tr: t } = useDynamicUi()`
  so their templates read naturally (`t('ui.save')`).

### The `http` abstraction
A single function:

```ts
type DynamicUiHttp = <T>(url: string, opts?: {
  method?, body?, query?, headers?,
  responseType?: 'json' | 'blob',
  contentType?: string,            // 'application/json' | 'multipart/form-data'
}) => Promise<T>
```

The library always hands it **complete URLs it received from the backend**
(`submitLink`, `deleteLink`, `search_url`, export url) — it has no endpoint
catalogue of its own. The host adapter maps these options onto axios/ofetch/fetch
and returns the **parsed body** (or a `Blob` when `responseType: 'blob'`).

---

## 3. The form pipeline

Components: `DynamicFormComponent` → `DynamicFormContainer` (recursive) →
`DynamicFormInput` → the `Base*` inputs. State lives in `useDynamicForm`.

```
fetchFormConfig(url)
   └─ http(url) ──> { data: schema }
        └─ initializeFormData(schema): walk inputs (incl. nested containers) and
           seed formState.formData with each input.name → default value
                                            (selects resolve value===selectedValue)

user edits ──> DynamicFormInput emits update:modelValue ──> formState.formData[name]

submitForm()
   1. validateForm()  (required / email / url / number)  → abort if errors
   2. convertToNestedDeep(formData):  "a[b][c]" → { a: { b: { c } } }
   3. containsFile(payload) ?
        yes → toFormData(payload)               // real multipart
              if method is PUT/PATCH → append _method, switch to POST  (Laravel)
        no  → send JSON
   4. http(submitLink, { method, body, contentType })
   5. navigate(redirectTo) ; notify.success(message)
      on error → setErrors(extractLaravelErrors(error))   // {field: message, general}
```

### Field naming is the contract
Inputs are keyed by `name` using **bracket notation** (`name_translations[en]`,
`files[branding][logo]`, `values[0][value_translations][en]`). The flat map is
what the UI mutates; `convertToNestedDeep` rebuilds the nested object on submit,
and `toFormData` rebuilds the same bracket paths for multipart. Keeping one flat
keyspace is what makes deeply‑nested and repeatable structures "just work".

### Repeatable containers
A container with `repeatable: true` holds a **template item** (`values[0]`).
`DynamicFormContainer` clones that template per added item, swapping only the
**item index** while preserving the rest of every field's path — so
`values[0][value_translations][en]` becomes `values[1][value_translations][en]`,
never `values[1][en]`. Added items seed empty values into `formData`; removed
items delete their keys.

The item index is the `[n]` **immediately following the container's own `name`**,
not the first `[n]` in the field name. That distinction matters because
repeatable containers **nest**: in `pricing_tiers[2][features][en][0][value]` the
first `[n]` is the tier, so the `features` container must rewrite `[0]` (the
feature) and leave `[2]` alone. Each level therefore renders its own add/remove.

### Files
`BaseImageInput` emits the selected `File` (via `file-selected`). Because that
`File` lands in `formData`, `containsFile` detects it and the whole submit
switches to multipart — no per‑form configuration needed.

---

## 4. The table pipeline

Components: `BaseTable` composes `BasePaginator`, `TableFilterModal`,
`DynamicTableRow`, and `DynamicDeleteModal`. Schema + state come from the host.

```
host: http('/x/table-data')  ──> new TableColumns(table_data)   // headers + meta
host: useTableData(seed)      ──> reactive { filters, totalItems, totalPages }
host: fetch rows with filters ──> pass as :table-content
host: watch(filters, refetch) // sort / page / filter all mutate filters

BaseTable renders:
  • <thead> from columns.getHeaderColumns(); clicking a sortable header flips
    filters.sort_column / sort_direction
  • rows: DynamicTableRow per entity, rendered by each column.display_type
    (string | link | badge | boolean | number | color | date | actions)
  • <BasePaginator> bound to filters.current_page / per_page (+ totalItems)
  • <TableFilterModal> edits filters.tableFilters[] (column/method/value)
  • row "action" buttons: emitName "deleteButtonClicked" opens DynamicDeleteModal
    (which DELETEs action.link via http + notify); any other emitName bubbles up
    via @dynamic-emit for the host to handle
```

`TableColumns` accepts the new `table_data` object **or** a legacy bare‑columns
payload, and exposes `getHeaderColumns()` (columns with `show_in_table`).
`useTableData` is a tiny factory for the reactive filter/sort/paging state — the
single source of truth that the host watches to re‑query.

### Export
`useTableExport().downloadExport(url, filters, fileName?)` calls
`http(url, { responseType: 'blob', query: {...filters} })`, then builds an
`<a download>` and clicks it. (The export **button** lives in the host's
`PageTitle`, which calls this composable.)

---

## 5. Design rules (why it stays portable)

1. **No framework imports in the library.** No `#imports`, `#app`, `nuxt/*`,
   `vue-router`, or `vue-i18n`. Verified by grep in CI/build.
2. **All side effects go through the injected context.** HTTP, navigation,
   toasts, translation, date formatting — never called directly.
3. **The backend drives the UI.** Forms and tables are pure functions of the JSON
   schema; adding a field/column is a backend change, not a frontend one.
4. **One flat keyspace** for form values; nesting/serialization is derived.
5. **Relative imports inside the module + a single `index.ts` barrel**, so the
   folder lifts out into its own package with a Vite library build and no churn.

---

## 6. Extending it

- **New input type** → add a branch in `DynamicFormInput.vue` (+ a `Base*`
  component) and a `type` in `IDynamicForm`.
- **New cell renderer** → add a `display_type` branch in `DynamicTableRow.vue`
  and to `ColumnDisplayType` in `SearchableTable`.
- **New host capability** → add an optional field to `DynamicUiServices`, a
  default in `buildContext`, and consume it via `useDynamicUi()`.

---

## 7. Current decoupling status

The library has **no Nuxt imports** and is fully DI‑driven. For now it still
relies on the host bundler auto‑importing Vue APIs (`ref`, `computed`, …), which
Nuxt does automatically. To ship as a standalone npm package, the only remaining
step is mechanical: add explicit `import { ref, computed, ... } from 'vue'` to
each component and add a Vite **library** build + `package.json` (peer deps:
vue, lucide-vue-next, vue-multiselect, @vueform/toggle). The folder is already
shaped for that lift (relative internals, single barrel, peer‑dep‑only externals).
