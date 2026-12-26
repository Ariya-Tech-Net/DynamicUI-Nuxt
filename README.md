# @ariyatech/dynamic-ui

> **Free for non-commercial use.** © Ariya Tech — see [LICENSE](LICENSE). No selling, and no changing the Ariya Tech or DynamicUI name or logo, without written permission. For a commercial licence: https://ariya-tech.net

Schema-driven **forms**, server-driven **tables** and **show** pages for Vue 3,
delivered as a ready-made **Nuxt layer** — a collapsible panel shell (sidebar,
language dropdown, dark-mode toggle), a notifications bell, maps, and the base
inputs, all wired together. The library renders complete admin UIs from the JSON
your backend returns, and stays decoupled from your app by receiving its host
integrations (HTTP, i18n, toasts, navigation) through **dependency injection**.

- 🧩 **Dynamic forms** — a full form (inputs, selects, color/toggle/image,
  repeatable containers) from a JSON schema, with validation, multipart upload,
  and submit/redirect handled for you.
- 📊 **Dynamic tables** — a sortable, filterable, paginated, exportable table
  from a JSON `table_data` schema + a rows endpoint.
- 📄 **Show pages** — a read-only detail view from a JSON schema.
- 🖥️ **Panel shell** — collapsible sidebar, language dropdown, dark-mode toggle,
  and a page header (`PageTitle`) with filter chips + export.
- 🔔 **Notifications** — an inbox list and a top-bar bell with optional Firebase
  push (FCM) and PWA install helpers.
- 🗺️ **Maps** — Google Maps pickers/viewers, plus a keyless Leaflet/OSM fallback.

> **Distribution:** a Nuxt layer **from git — no build step**. Nuxt compiles the
> `.vue`/`.ts` sources in place, so a fix ships as a **git tag**, not a publish
> pipeline. This README documents the **Nuxt** path; the `core/` tier is
> framework-agnostic Vue and can run in a plain Vite app, but that is not the
> supported story here (see [Architecture](#13-architecture)).

---

## Table of contents

1. [Requirements](#1-requirements)
2. [Full setup guide (Nuxt)](#2-full-setup-guide-nuxt)
3. [The services contract](#3-the-services-contract)
4. [Dynamic forms](#4-dynamic-forms)
5. [Dynamic tables](#5-dynamic-tables)
6. [Show pages](#6-show-pages)
7. [Dynamic pages](#7-dynamic-pages)
7b. [Dashboards](#7b-dashboards)
8. [The panel shell & page header](#8-the-panel-shell--page-header)
9. [Notifications & push (FCM)](#9-notifications--push-fcm)
10. [Maps](#10-maps)
11. [Public API reference](#11-public-api-reference)
12. [Theming](#12-theming)
13. [Architecture](#13-architecture)
14. [Releasing & upgrading](#14-releasing--upgrading)
15. [Claude Code skills](#15-claude-code-skills)

---

## 1. Requirements

**Peer dependencies** — installed in the host app:

```
nuxt@^4  vue@^3.4  lucide-vue-next  @nuxtjs/tailwindcss  @jd1378/tailwindcss-rtl
@nuxtjs/i18n   # optional — required by DuiSidebar + DuiLangDropdown
firebase       # optional — required only for NotificationsBell push (FCM)
```

> **Do NOT import `vue-multiselect/dist/vue-multiselect.css` in your host app.**
> The layer already imports it (in `assets/css/_selectInput.css`) and then themes it.
> A second import from the host lands **after** the layer's stylesheet and re-applies
> vue-multiselect's own Vue-green to the chips and the highlighted option, undoing the
> brand colours. (The overrides are specificity-hardened as of 1.1.0, so a stray
> import no longer breaks them — but it is still dead weight.) The same goes for
> `@vueform/toggle/themes/default.css`.

---

## 2. Full setup guide (Nuxt)

### 2.1 Install

Add the package over SSH and **pin a tag** so upgrades are deliberate:

```bash
pnpm add "github:Ariya-Tech-Net/DynamicUI-Nuxt#1.0.0"
```

> **Why SSH, not `extends: ["gitlab:…"]`?** The giget shorthand downloads a
> tarball over the GitLab HTTPS API; the repo is private, so it would need a
> `GIGET_AUTH` token in every shell and CI job. A git dependency reuses your
> existing SSH key, records the resolved commit in `pnpm-lock.yaml`, and installs
> the layer's own deps (`vue3-toastify`).

### 2.2 Extend the layer

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  extends: ["@ariyatech/dynamic-ui/nuxt"],
});
```

> Extend **`@ariyatech/dynamic-ui/nuxt`**, not the bare name. `exports["."]`
> resolves to `core/index.ts` so `import { … } from "@ariyatech/dynamic-ui"`
> works in your app code; that file re-exports `.vue` SFCs, which jiti cannot load
> while reading a layer's config. Extending the bare name fails with
> `Unknown file extension ".vue"`. `exports["./nuxt"]` is the layer entry.

That single line contributes the `@ariyatech/dynamic-ui` alias, the panel
stylesheet, the Tailwind `primary` scale + safelist, the `Dui*` components,
`useDark()`, and four plugins (dynamic-ui, toastify, i18n-init, loading-bar).
Nuxt deep-merges layer config into yours, and **the host always wins on
conflicts** — so you can override any of it.

### 2.3 Provide your HTTP adapter

The layer installs the DI plugin for you. The one thing it cannot know is how your
app authenticates, so provide an adapter and it is used for **every** request:

```ts
// app/plugins/dynamic-ui-http.ts
import type { DynamicUiHttp } from "@ariyatech/dynamic-ui";

export default defineNuxtPlugin(() => {
  const dynamicUiHttp: DynamicUiHttp = (url, o = {}) => {
    const { api } = usePanelAPI(o.contentType ?? "application/json");
    return api(url, {
      method: o.method, body: o.body, query: o.query,
      responseType: o.responseType, headers: o.headers,
    });
  };
  return { provide: { dynamicUiHttp } };
});
```

The layer resolves `$dynamicUiHttp` lazily per request, so plugin ordering doesn't
matter (layer plugins run *before* the host's). Omit it entirely and the library
falls back to plain `$fetch` against `runtimeConfig.public.dynamicUi.apiBase` —
enough for public, unauthenticated forms.

Everything else the layer wires from what it finds: `$i18n` for `t`, `$toast` for
`notify`, `navigateTo`/`useRouter` for navigation.

#### Real upload progress

When a submit carries a File/Blob, `useDynamicForm.submitForm()` calls your adapter
with `contentType: "multipart/form-data"` **and** an `onUploadProgress(percent)`
callback in the options. Call it with `0-100` as the body uploads and the form's
submit button fills in live (`BaseButton`'s `progress` prop, wired automatically by
`DynamicFormComponent` from `formState.uploadProgress`) — ignore it and nothing
breaks, the button just falls back to its plain spinner.

`fetch`/`ofetch` (and therefore `$fetch`) have **no upload-progress hook** — only
`XMLHttpRequest` does — so honouring the callback means routing that one call
through XHR instead of your usual client. The package ships a small wrapper for
exactly this, `xhrUpload` (`@ariyatech/dynamic-ui/utils/xhrUpload`), which the
package's own `$fetch` fallback already uses. Reuse it in your adapter:

```ts
// app/plugins/dynamic-ui-http.ts
import type { DynamicUiHttp } from "@ariyatech/dynamic-ui";
import { xhrUpload } from "@ariyatech/dynamic-ui/utils/xhrUpload";

export default defineNuxtPlugin(() => {
  const dynamicUiHttp: DynamicUiHttp = (url, o = {}) => {
    // Only the file-carrying path needs the XHR side-channel — everything
    // else keeps going through your normal client (ofetch/$fetch/axios/…).
    if (o.contentType === "multipart/form-data" && o.onUploadProgress) {
      return xhrUpload({
        url: resolveUrl(url),           // your own baseURL join
        method: o.method,
        body: o.body,                   // a FormData instance
        headers: { Authorization: `Bearer ${token}`, ...o.headers },
        onUploadProgress: o.onUploadProgress,
      });
    }

    const { api } = usePanelAPI(o.contentType ?? "application/json");
    return api(url, {
      method: o.method, body: o.body, query: o.query,
      responseType: o.responseType, headers: o.headers,
    });
  };
  return { provide: { dynamicUiHttp } };
});
```

`xhrUpload` rejects with an `ofetch`-`FetchError`-shaped object
(`{ response: { status, _data, data } }`), so `extractLaravelErrors()` keeps working
unchanged on an upload failure — a 422 still populates `formState.errors` per field.

### 2.4 Runtime config

```ts
// nuxt.config.ts — override any of these
runtimeConfig: {
  public: {
    dynamicUi: {
      apiBase: "",                          // fallback $fetch base URL
      pageResolveUrl: "/api/dynamic-page",  // the §10 catch-all's resolver — unset ⇒ no request, plain 404
      platformUrl: "/api/platform",         // branding, public (§11) — unset ⇒ never requested
      defaultTheme: "panel",                // preset painted when no brand is sent (§11.8)
      googleMapsApiKey: "",                 // empty → the keyless Leaflet/OSM map components
      mapQuery: "33.5,36.2",                // default map centre, "lat,lng"
      forceAriyaLogo: false,                // staging splash, from NUXT_IS_PREVIEW_MODE
    },
    // Only needed for NotificationsBell push (see §8).
    firebase: {
      apiKey: "", authDomain: "", projectId: "",
      messagingSenderId: "", appId: "", vapidKey: "",
    },
  },
},
```

#### Env keys

Every `dynamicUi.*` default above comes from an env var at **build** time. The two
columns are not the same name: the left one is what `nuxt.config.ts` reads while the
app is being built; the right one is the name Nuxt derives from the config *path*, and
is the only one that can still move the value in an **already-built** app.

| Build-time env | Runtime override (built app) | Unset means |
|---|---|---|
| `NUXT_PUBLIC_DYNAMIC_UI_API_BASE` | *(same)* | relative paths go to the Nuxt origin — fine only with a host `$dynamicUiHttp` or a proxy |
| `NUXT_PUBLIC_DYNAMIC_UI_PAGE_RESOLVE_URL` | *(same)* | no resolver — the catch-all makes no request and every unmatched URL is a 404 (usually `/api/dynamic-page`) |
| `NUXT_PUBLIC_DYNAMIC_UI_PLATFORM_URL` | *(same)* | no platform request — built-in palette and the host's own props (usually `/api/platform`) |
| `NUXT_PUBLIC_DYNAMIC_UI_DEFAULT_THEME` | *(same)* | `panel` — an unbranded tenant gets that preset in the `--dui-default-*` tier; `""` paints none |
| `NUXT_PUBLIC_GOOGLE_MAPS_API_KEY` | `NUXT_PUBLIC_DYNAMIC_UI_GOOGLE_MAPS_API_KEY` | maps fall back to keyless Leaflet/OSM |
| `NUXT_PUBLIC_MAP_QUERY` | `NUXT_PUBLIC_DYNAMIC_UI_MAP_QUERY` | no configured map centre |
| `NUXT_IS_PREVIEW_MODE` | `NUXT_PUBLIC_DYNAMIC_UI_FORCE_ARIYA_LOGO` | the splash uses the host logo — a staging build looks like production |

Encryption needs one more key, `NUXT_PUBLIC_DYNAMIC_UI_ENCRYPTION_PUBLIC_KEY`. Unset means requests
are not encrypted, tokens are cookies and pages render on the server, as usual. See
[§12b](#12b-encryption).

> **The layer warns about each one it finds unset**, once, at dev/build start
> (`WARN [dynamic-ui] N of 7 env keys are not set`), naming the key and what the app
> does without it. Every key has a fallback, so an unset one is otherwise invisible
> until the feature it feeds silently does nothing. A value supplied any other way —
> either env name, or `runtimeConfig.public.dynamicUi` in your own `nuxt.config.ts` —
> counts as set and is not reported. Silence the block with
> `dynamicUi: { envWarnings: false }`.

### 2.5 Stylesheets & the `dark` binding

The layer registers its sheet as `tailwindcss.cssPath`, so **a Nuxt consumer gets
it for free** — don't set `cssPath` yourself or you'll shadow it. The host owns
the `<html class="dark">` binding, because the layer must not fight your root
component for it:

```ts
// app.vue
const { isDark } = useDark();
useHead({ htmlAttrs: { class: computed(() => (isDark.value ? "dark" : "")) } });
```

### 2.6 The panel shell

Three components are auto-imported by the layer — no `import` needed:

| Component | Purpose |
|---|---|
| `<DuiSidebar>` | collapsible app shell: mobile drawer, desktop icon rail, profile popup |
| `<DuiLangDropdown>` | locale switcher; writes the `i18n_locale` cookie, then reloads |
| `<DuiDarkModeToggle>` | flips `useDark()`; writes the `theme` cookie |

Plus **`<AppSplash>`**, imported from the package root — the boot screen, rendered once
at the root of `app.vue` while the app hydrates.

> **Use `<DuiSidebar>` and `<AppSplash>` from the package. Don't write your own.**
> They are the two components every screen sits inside, and both carry behaviour that
> is invisible until it's missing: the splash honours `forceAriyaLogo` (which is what
> keeps a staging deploy visibly distinct from production) and paints from the `--dui-*`
> brand hooks; the sidebar persists collapse state per portal, sums group badges from
> their children, and consumes `nav` in exactly the shape the backend already sends.
> A hand-rolled equivalent drifts from the schema and from the theme.

```vue
<!-- app.vue -->
<script setup lang="ts">
import { AppSplash } from "@ariyatech/dynamic-ui";
const booting = ref(true);
onMounted(() => { booting.value = false; });
</script>

<template>
  <AppSplash v-if="booting" tone="panel" app-name="Dental Clinic" logo="/images/logo.png" />
  <NuxtLayout v-else><NuxtPage /></NuxtLayout>
</template>
```

**Feed the sidebar from the session request.** The nav belongs on the profile /
`check-login-status` call the app already makes on boot — not a separate `/sidebar`
fetch. Which sections a user may reach is decided by the same check that decided they
are logged in, so splitting them means two requests that can disagree, two waterfalls
before the shell can paint, and a stale nav that can outlive the session. Full rationale
and payload shape: `NUXT_INTEGRATION.md` §9.6.

```jsonc
GET /api/profile  →  { "user": { … }, "sidebar": { "brandName": …, "home": …, "nav": [ … ] } }
```

> **Why the language switch reloads the page.** Swapping the vue-i18n locale in
> place only retranslates strings the *frontend* owns. Every schema on screen —
> form labels, table headers, show fields — was translated by the API for the
> previous locale and would stay stale until its next fetch. So `DuiLangDropdown`
> persists the cookie and hard-reloads: the layer's `i18n-init` plugin restores
> the new locale *before* hydration, and every request goes back out translated.

`app/layouts/dynamic-panel.vue` wires all three and is registered as the
`dynamic-panel` layout, so you can point a route at it to confirm the layer is
installed. For a real panel, **copy it into your own `app/layouts/`** and edit the
nav + user blocks — a host layout of the same name shadows the layer's.

`<DuiSidebar>` takes portal chrome through three slots:

| Slot | Where it renders | Slot props |
|---|---|---|
| `#header-actions` | **both** the mobile top bar and the desktop brand row | `{ context: "mobile" \| "desktop" }` |
| `#footer-controls` | bottom bar, above the profile trigger; stays in the collapsed rail (centred) | `{ compact }` |
| `#profile-menu` | inside the profile popup | `{ compact }` |

Put **always-visible** controls (a shift toggle, a notifications bell) in
`#header-actions` — on mobile the footer is behind the drawer, so a control down
there costs the user a tap to even see. Use `context` to render a tighter variant on
mobile, or skip one side entirely:

```vue
<DuiSidebar variant="panel" :nav="nav" home="/dashboard" …>
  <template #header-actions="{ context }">
    <NotificationsBell v-if="context === 'mobile'" align="end" />
    <NotificationsBell v-else align="start" />
  </template>
</DuiSidebar>
```

Anything you anchor in `#footer-controls` sits at the **bottom** of the column, so
its popover must open **upward** or it drops off the viewport — pass `side="top"`
(§8) to `NotificationsBell`, and mirror that in any popover of your own.

### 2.7 (Optional) PWA + push notifications

Push, PWA install, and the service-worker lifecycle are **host-owned client
plugins** — the library ships the reusable state/helpers (`utils/fcm`,
`utils/pwaInstall`) but not the plugins, so a consumer that doesn't want a service
worker isn't given one. To turn it on:

**1) Set `runtimeConfig.public.firebase`** (see §2.4) with your Web Push
`vapidKey` (Firebase Console → Project settings → Cloud Messaging → Web Push
certificates).

**2) Serve two static files** from `public/` (the library does *not* ship them):

- `public/sw.js` — your app-shell service worker (calls `skipWaiting()`), scoped `/`.
- `public/firebase-messaging-sw.js` — the FCM worker, served as JS (HTTP 200).
  Static-only deploys have no server routes, so make sure it's a real file.

**3) Add the host plugins**, importing the helpers from the package:

```ts
// app/plugins/fcm.client.ts
import { initFcmForeground, registerFcmSw } from "@ariyatech/dynamic-ui";

export default defineNuxtPlugin((nuxtApp) => {
  const cfg = (useRuntimeConfig().public as any).firebase;
  if (!cfg?.apiKey) return;
  registerFcmSw();                     // register+activate the FCM worker early
  const toast = nuxtApp.$toast as any;
  initFcmForeground(cfg, (title, body) => {
    const msg = [title, body].filter(Boolean).join(" — ");
    if (msg) (toast?.info ?? toast?.success)?.(msg);
  });
});
```

```ts
// app/plugins/pwa-install.client.ts — capture the one-shot beforeinstallprompt
import {
  deferredInstallPrompt, isAppInstalled, isStandalone,
  type BeforeInstallPromptEvent,
} from "@ariyatech/dynamic-ui";

export default defineNuxtPlugin(() => {
  if (!import.meta.client) return;
  const w = window as any;
  isAppInstalled.value = isStandalone() || w.__pwaInstalled === true;
  if (w.__pwaInstallPrompt) deferredInstallPrompt.value = w.__pwaInstallPrompt;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    w.__pwaInstallPrompt = e;
    deferredInstallPrompt.value = e as BeforeInstallPromptEvent;
  });
  window.addEventListener("appinstalled", () => {
    isAppInstalled.value = true;
    deferredInstallPrompt.value = null;
    w.__pwaInstallPrompt = null;
  });
});
```

`pwa.client.ts` (registers `/sw.js` and reloads on `controllerchange`) needs
nothing from the package — keep it as-is. Then drop `<NotificationsBell>` into
your header (§8).

---

## 3. The services contract

The library reads everything host-specific from the injected context. The layer
fills it in for you; this is the full surface:

| Service | Required | Default if omitted | Used for |
|---|---|---|---|
| `http(url, opts?)` | ✅ | `$fetch` vs `apiBase` | every request (schema, submit, search, export, delete, notifications) |
| `config` | – | `{}` | `googleMapsApiKey`, `mapQuery` for the map components |
| `t(key, fallback?)` | – | built-in EN → key | button/label strings |
| `notify.{success,error}` | – | no-op | submit/delete/enable-push toasts |
| `navigate(to)` | – | `location.assign` | redirect after submit, row/notification links |
| `navigateBack()` | – | `history.back()` | the form's "Back" button |
| `loadLocaleMessages(code)` | – | no-op | `LanguagesTapSelector` lazy locale load |
| `formatDate(iso)` | – | `toLocaleDateString()` | `date` cells, notification timestamps |

`http` options: `{ method?, body?, query?, headers?, responseType?: 'json'|'blob', contentType?: string }`.
The library always passes **full/relative URLs it was handed** — it never needs
your endpoint catalogue.

---

## 4. Dynamic forms

```vue
<script setup lang="ts">
import { onMounted } from "vue";
import { DynamicFormComponent, useDynamicForm } from "@ariyatech/dynamic-ui";

const form = useDynamicForm();
onMounted(() => form.fetchFormConfig("/admin/ui-settings/form"));
</script>

<template>
  <DynamicFormComponent
    v-if="!form.formState.value.isLoading"
    :dynamic-form="form"
    submit-button-text="Save"
    :show-cancel-button="false" />
</template>
```

`useDynamicForm`:
1. `fetchFormConfig(url)` GETs the schema (`{ data: IDynamicFormData }`) and seeds
   reactive `formState.formData`.
2. The component renders inputs/containers from `schema.inputs`.
3. On submit it validates, converts bracket keys to nested objects, and POSTs to
   `schema.submitLink`. **If any field holds a `File`, it is sent as
   `multipart/form-data`** (with `_method` spoofing for PUT/PATCH). On success it
   calls `notify.success(message)` then `navigate(schema.redirectTo)`.

**Choosing where to go after a save.** `redirectTo` may also be a **list** of
destinations instead of a URL. The form then asks — a modal of
`{ name, url, icon? }` buttons plus **"Stay on this page"** — and only *after* the
server confirmed the save, so every way out of it is safe:

```jsonc
"redirectTo": [
  { "name": "Back to invoices", "url": "/invoices",             "icon": "List" },
  { "name": "Add a payment",    "url": "/invoices/91/pay",      "icon": "CreditCard" },
  { "name": "Create another",   "url": "/invoices/create" }
]
```

An empty/unusable list means "no redirect" — the user just stays. A form rendered
in a modal (`redirect-on-success="false"`) never shows the prompt.

**The response wins.** If the submit response body carries a **`redirect_to`**, it
overrides the schema's `redirectTo` — the schema is built before the save, so it
can't name a route that depends on the result (`{"id": 91, "redirect_to":
"/invoices/91"}`). It takes the same two shapes, so the server can answer with a
choice too. Contract: [`NUXT_INTEGRATION.md` §2.15](NUXT_INTEGRATION.md).

**`file` and `image` are different widgets.** `image` renders the thumbnail picker
(`BaseImageInput`) and accepts images only; `file` renders `BaseFileInput` — any
type, with an extension icon, name, size and a link to the already-stored file.
They share the same `file-selected` contract, so both drop a `File` into
`formData` and flip the submit to `multipart/form-data`. Send `image` only for
fields that really are images.

**Backdrops.** A form, a tabbed form and a show page each accept an optional
`background` — a hex colour (`#0f172a`) or an image URL (absolute `http(s)`, a
base64 `data:image/…`, or a same-origin `/path`), cover-fitted when it's an image.
The value is validated by `backgroundStyle()` before it reaches the `style`
attribute, so an unrecognised one degrades to the default surface instead of
injecting CSS. Show pages and tabbed forms become a padded, rounded panel when one
is set. See `NUXT_INTEGRATION.md` §2.16 / §6.7.

### Tabbed forms (`data.tabs`)

A `…/form` endpoint may return a **`TabbedForm`** — several independent forms in
tabs — and `DynamicFormComponent` switches to `DynamicTabbedFormComponent`
automatically. Beyond rendering the tab bar it handles two things:

- **The open tab lives in the URL hash** (`…/patients/9/edit#records`), so a
  reload comes back to it — and a show page's **Edit** action forwards its own
  hash, which is how "I was on tab #3, I hit Edit" opens tab #3 of the form.
- **"Save all"** submits every tab in order, marks each header **✓**/**✗** as it
  resolves, opens the first failing tab, and on a second click re-sends **only
  what's still missing**. It redirects once every tab is in. The server controls
  the button with `saveAll` on the `TabbedForm` (default `true`; send `false` to
  hide it). See [`NUXT_INTEGRATION.md` §7](NUXT_INTEGRATION.md).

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

Input `type`s: `string | number | email | password | tel | url | textarea | textEditor |
select | multi-select | file | image | color | boolean | date | datetime-local | time |
map | rating | tags | list | range | signature | phone | emoji | orderable_list | custom | hidden`.
A `custom` field renders through the host's `#custom` slot (§ below); an `emoji` field
submits the glyph itself.
A `select`/`multi-select` may use static `options` or remote search via
`allowedValues.search_url` (the library calls `http(search_url, { query: { keyword } })`).

A `repeatable` container (`values` above) renders an "add" button both in its header
**and** below the last row — the same `addGroup()` either way — and smooth-scrolls
the newly added row into view, so adding to a long list doesn't leave the user
looking at an unchanged screen. Purely presentational: no schema key controls it, and
the submitted bracket-indexed payload (`values[0][…]`, `values[1][…]`, …) is unchanged.

### Orderable list (`type: "orderable_list"`)

A drag-sortable list. The backend sends the **items**; the field submits the **order**
— an array of `{ id, index }` (NUXT_INTEGRATION.md §2.6):

```jsonc
// schema
{ "name": "order", "type": "orderable_list", "label": "Category order",
  "items": [ { "id": 7, "label": "Drinks", "description": "12 products" },
             { "id": 3, "label": "Food" } ] }

// submitted
{ "order": [ { "id": 3, "index": 0 }, { "id": 7, "index": 1 } ] }
```

The index is sent explicitly rather than implied by array position — array order
survives neither a PHP associative array nor a queue round-trip reliably, and a sort
column is not where you want to discover that.

Rows can also be moved with **up/down buttons**, not only by dragging: HTML5
drag-and-drop never fires on touch, so a drag-only list is unusable on a phone and
unreachable from a keyboard. `BaseOrderableList` is also exported standalone if you
want it outside a dynamic form.

### Rating, tags, range, signature

| `type` | Submits | Notes |
|---|---|---|
| `rating` | a number | `max` stars (default 5), `allowHalf` for 4.5. Clicking the current score clears it — otherwise an optional rating can never be emptied once touched. |
| `tags` | `string[]` | Free-text chips. `suggestions` are hints, **not** a constraint — when the options are known, use a `multiple` select. Enter/comma commits, Backspace deletes the last, dupes are folded case-insensitively. |
| `range` | a number | `min`/`max`/`step`/`unit`. Uses `accent-primary`, so the native slider follows the brand in light, dark and RTL for free. |
| `list` | an array of scalars | The `features[]` field — a column of input rows. `itemType` picks the row control; blank rows are never submitted. **Not `tags`**: tags are deduped chips for keywords, a list is real input boxes for content, keeps duplicates, and its order is data. |
| `signature` | a base64 PNG data URL | Pointer events → mouse, finger and stylus in one path. Canvas is sized to `devicePixelRatio`, or the archived PNG is permanently blurry on a retina screen. |

Each is also exported standalone (`BaseRating`, `BaseTagsInput`, `BaseRange`,
`BaseSignaturePad`, `BaseEmojiInput`, `BaseListInput`).

### Custom component (`type: "custom"`)

The escape hatch: the server declares a field the library has no built-in for, and the
host renders it through a scoped `#custom` slot. It keeps its position in the form and its
value submits under the field's `name`:

```vue
<DynamicFormComponent :dynamic-form="form">
  <template #custom="{ input, modelValue, update }">
    <CoverageMap
      v-if="input.component === 'coverage-map'"
      :model-value="modelValue"
      v-bind="input.componentProps"
      @update:model-value="update" />
  </template>
</DynamicFormComponent>
```

The slot follows the form wherever it renders: a **tabbed form** forwards it into every
tab (pass it to `DynamicFormComponent` as above), and a **show page's action form** is
rendered by `DynamicShowComponent` itself — so pass `#custom` to *that* component, since
the host has no inner form to reach.

Backend: `DynamicInput::customComponent('coverage', __('Coverage'))->component('coverage-map')->componentProps([...])->value($v)`.
Top-level fields only for now (not inside a repeatable container).

**The signature's edit story is the part to know.** On edit, `value` is the *stored
URL*, not a data URL, and the pad shows it behind a "Sign again" button. Only a
freshly-drawn signature comes back with a `data:` prefix — which is exactly how the
backend tells "untouched" from "re-signed" (NUXT_INTEGRATION.md §2.10). Validate it as
a plain string, or an unchanged edit fails for no reason.

Every bound is enforced **server-side too**. The widgets only shape what a user can do;
the request body is JSON a client can post anything into — a rating of `999`, a 10MB
tag. See the PHP README.

---

## 5. Dynamic tables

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
built-in delete confirmation (a column action with `emitName: "deleteButtonClicked"`
opens it and DELETEs `action.link`). Sorting/paging/filtering mutate
`tableData.filters`; your `watch` re-fetches.

**Rows: schema vs. custom** — pass `:table-content` to auto-render rows from the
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

`display_type`: `string | link | badge | boolean | toggle | rating | image | number |
color | date | actions`.

- **`rating`** — filled stars out of `max` (default 5). 3 of 5 renders as **three gold
  stars and two gray**. Gold rather than the brand colour: a rating is a universal
  gold-star convention, and tinting it with the brand reads as decoration, not a score.
- **`toggle`** — the same boolean a `boolean` column shows as a Yes/No pill, but a
  **switch you can flip**. With a `linkAddress` the cell POSTs `{ value }` there itself
  (`:id` substituted from the row) and persists with no host wiring; without one it
  emits `toggleChanged`. The flip is optimistic and **reverted on failure** — a switch
  left flipped after a failed request tells the user it saved when it didn't.
- **`image`** — a thumbnail, read from `image_key` when the column declares one and from
  `display_key` otherwise. Click to open it full size; mark the column `editable` and
  clicking **replaces** it instead, uploading the picked file to `editableUrl` as
  multipart. The src is validated before it reaches `<img>`, by the same rule an `icon`
  goes through.

None of them changes `type`, so a rating column still filters/sorts as a number, a
toggle keeps its Yes/No filter, and an image column keeps an ordinary text filter. All
work in rows, cards **and** tree nodes, because all three share `DynamicCell`.

**Inline editing.** `table_data.editable` + `editableUrl`, plus `editable` on each
column you want editable, turn a cell into an editor on click — the control is derived
from the column's `type` (`select` → a dropdown of its own `allowed_values`, `date` → a
date picker, `image` → a file picker). It opens on the current value, focused and
selected; Enter commits, Escape abandons, blur commits. Committing POSTs
`{ id, column, value }` and then **adopts the response** — return `{ row: { … } }` and
the whole row re-renders, so an edit that also moved a total or a status stays truthful.
Optimistic, reverted on failure. Full contract: `NUXT_INTEGRATION.md` §3.5–§3.6.

**Row actions: `hasAction` + `linkAction`, never a URL on the column.** A table's
clickable targets live in an **actions column** — `TableColumn::actions()` (or
`->hasAction()`), whose cell holds an array of `ColumnAction`s. Use the
`showAction` / `editAction` / `deleteAction` helpers, and `ColumnAction::linkAction()`
for anything else:

```php
'actions' => [
    ColumnAction::showAction($order->id, 'order'),
    ColumnAction::editAction($order->id, 'order'),
    ColumnAction::linkAction(
        link:     route('nuxt_admin.orders.invoice', $order),
        iconName: LucideIcons::FileText,
        label:    __('Invoice'),
    ),
    ColumnAction::deleteAction($order->id, 'order'),
],
```

`has_action` is the one cell shape the frontend renders as **controls** — icon, label,
per-mode colour, and the `emitName` escape hatch that delete confirmation rides on. A
URL hung off the column has none of that, and a row routinely needs four destinations,
not one. (`linkAddress` is a different feature and still correct for what it is: it
turns a cell's own **text** into a link to a related entity, and it is what a `toggle`
cell POSTs to — see `NUXT_INTEGRATION.md` §3.1/§3.3.)

**Navigating to a show page: the primary cell, not a button.** A row reaches its detail
page through its own name/code cell, and a relational cell (`user_id`, `customer_id`)
links to the *related* record's show page. Same mechanism as any row button — `has_action`
on the column, a `ColumnAction` in the Resource — and what makes it read as text instead
of a button is simply **a label with no icon**:

```php
// column: fluent ->hasAction(), never TableColumn::actions() (that kills search + sort)
TableColumn::text('name', __('Name'))->hasAction(),

// resource: iconName: null is the whole difference between a link and a button
'name'    => [ColumnAction::showAction($this->id, 'member', label: $this->name, iconName: null)],
'actions' => ColumnAction::generateActions($this->id, 'member'),   // no show button
```

`generateActions()`'s `$withView` now defaults to **false** — the primary cell is the
route, so a show button beside it is a duplicate. A table that has *not* linked its
primary column must pass `withView: true`. Two things to know: mark the column
`->cardTitle()` if the resource also renders as cards, and the export writes the action's
**label** into the sheet. Full rules: `NUXT_INTEGRATION.md` §3.3.2–§3.3.3.

**Export.** The button lives on `PageTitle`, not on `BaseTable`, and it renders only
when it is given a URL — so pass the one the schema carries:

```vue
<PageTitle
  :page-title="t('products.title')"
  :export-url="columns?.exportUrl"                      <!-- from table_data.exportUrl -->
  :export-filters="tableData?.filters"                  <!-- so the export matches the view -->
  :filters="tableData?.filters.tableFilters"
  :table-columns="columns"
  @filter-button-clicked="filterOpen = true" />
```

It downloads `GET <exportUrl>` as a blob via `useTableExport().downloadExport`.
Backend side, `enableExport(true)` alone is **not** enough — call
`->exportUrl(route(...))`, which sets both. Enabling export without a URL leaves the
frontend with nothing to fetch, and the button stays hidden.

Every cell is rendered by **`DynamicCell`**, which owns the whole `display_type`
dispatch. Cards and tree nodes render the same component, so a badge, link or boolean
looks identical in all three — and a new `display_type` is a one-file change.

### Cards view (same table, re-slotted)

A cards view is **not a second schema and not a second endpoint**. `DynamicCardGrid`
is prop-for-prop identical to `BaseTable` and reads the same `table_data` and the same
rows — so filtering, sorting, pagination, export and row actions keep working, and you
switch views by swapping the tag:

```vue
<DynamicCardGrid
  :table-columns="columns"
  :table-data="tableData"
  :table-content="rows"
  :loading="loading"
  :is-filter-modal-open="filterOpen"
  @close-filter-modal="filterOpen = false"
  @dynamic-emit="onRowAction" />
```

A table ⇄ cards toggle is then just `<BaseTable v-if="!asCards" … /><DynamicCardGrid v-else … />`,
with `columns.enableCards` telling you whether the backend offers one.

Columns declare where they land via `card_slot` — `title`, `subtitle`, `image`,
`badge`, `body`, `footer`, `hidden` (NUXT_INTEGRATION.md §3.4). **A column with no
slot still renders** as a labelled body field and the first one is promoted to the
title, so an un-annotated table produces usable cards with no backend change at all.
A `title` column carrying a `linkAddress` makes the whole card clickable.

Override the density with `grid-class` (default: 1 / 2 / 3 / 4 columns responsive).

### Tree view (hierarchies)

`DynamicTreeComponent` renders categories, menus, org charts. It takes the **flat rows
the index endpoint already returns** — each with a `parent_id` — and nests them itself,
so there is no recursive resource and no new row format. Serve them **unpaginated**:
the whole tree is built at once (a paginated tree would re-root children whose parent
sits on another page).

```vue
<script setup lang="ts">
import { DynamicTreeComponent } from "@ariyatech/dynamic-ui";
import type { DynamicTree } from "@ariyatech/dynamic-ui";

const schema = ref<DynamicTree>();
const rows = ref<Record<string, any>[]>([]);

async function load() {
  const meta = await myApi("/admin/categories/tree-data");
  schema.value = meta.tree_data;
  const res = await myApi("/admin/categories", { query: { per_page: 0 } }); // unpaginated
  rows.value = res.categories.data;
}
onMounted(load);
</script>

<template>
  <DynamicTreeComponent
    :schema="schema"
    :rows="rows"
    :loading="loading"
    @dynamic-emit="onNodeAction"
    @refresh="load" />
</template>
```

It gives you, from the schema alone:

- **expand / collapse**, seeded from `defaultExpandDepth` (`-1` = expand all);
- **search** — a hit keeps its ancestor chain and auto-expands it, because matching a
  leaf four levels down is useless if the branches stay shut;
- **schema-driven node columns** — the same `display_type` dispatch as a table row, so
  nodes carry badges, links and an actions column (`deleteButtonClicked` opens the
  built-in delete modal, exactly as in a table);
- **drag to re-order and re-parent** when `reorderable`. On drop it POSTs
  `{ id, parent_id, position }` to `reorderUrl` itself and emits `refresh`; with no
  `reorderUrl` it just emits `move` and you persist it. It refuses to drop a node into
  its own subtree — that would detach the branch from every root and the subtree would
  silently vanish.

- **create links** — `createUrl` as a plain URL drives the page header's create button
  (the same one a table gets); as an `:id` template it becomes a per-node **"add child"**
  instead, with the tokens filled from that node's row. See `NUXT_INTEGRATION.md` §8.3.

Orphan rows (parent filtered out) and cycles in the data are promoted to roots rather
than dropped, so bad data degrades instead of disappearing.

---

## 6. Show pages

`DynamicShowComponent` renders a read-only detail view from a schema; drive it
with `useDynamicShow`, which GETs the schema and exposes row actions
(`SHOW_ACTION`). The leaf renderers (`ShowField`, `ShowKeyValueSection`, …) are
internal — only the top-level component is public.

```vue
<script setup lang="ts">
import { onMounted } from "vue";
import { DynamicShowComponent, useDynamicShow } from "@ariyatech/dynamic-ui";

const show = useDynamicShow();
onMounted(() => show.fetch("/admin/orders/42/show"));
</script>

<template>
  <DynamicShowComponent :show="show" />
</template>
```

Three behaviours worth knowing:

- **An `icon` may be a URL, not just a Lucide name.** Every icon slot (header,
  tab, action, section, list item, field) goes through `LucideIcon`, which renders
  an `<img>` for an absolute `http(s)` URL, a `data:image/…`, or a same-origin
  `/path`, and looks the value up as a Lucide name otherwise. Anything else — a
  `javascript:` string, a protocol-relative `//host/x.png`, a name that isn't a
  real icon — renders nothing, so a server-supplied string can't become a sink.

- **Actions re-fetch the page.** After an action the component performed itself —
  a `method` link, or an action form that submitted — it calls `useDynamicShow`'s
  `refresh()` directly (published through the `SHOW_REFRESH` injection key), so
  the page never keeps rendering the state it had *before* the action. The
  `@refresh` emit still fires for hosts that load the schema some other way.
  `emitName` actions stay the host's to refresh, since the host owns that call.
- **The open tab lives in the URL hash** — `…/orders/42/show#items` — so a reload
  returns to it, and an action that navigates away carries it along: **Edit** from
  `#items` opens the `items` tab of the edit form (§7). An unknown key falls back
  to the first tab. The helpers are exported (`readTabHash`, `writeTabHash`,
  `initialTabKey`, `withTabHash`) if you render your own tab chrome.
- **A `table` section's columns can be sortable.** A column header shows a sort
  control when its key is in `sortableColumns` — omit that list to make every
  column sortable, or send `[]` to turn sorting off entirely. Clicking a header
  either sorts the section's `rows` client-side (the default), or — if the
  section sets a `sort_url` — GETs that URL with `sort_column`/`sort_direction`
  query params and swaps in the response's `rows` (and `columns`, if included).
  See `NUXT_INTEGRATION.md` §6.2.

---

## 7. Dynamic pages

Sections 4–6 each render one *part* of a screen. This one answers the question
before that: **what is this URL?**

Normally your app owns that answer — a `pages/products/index.vue` that knows to
fetch `table_data`, a `pages/products/[id].vue` that knows to fetch a `show`. But
the schema already describes the whole screen; those files only add *which* endpoint
to call, and the backend already knows that.

So a dynamic page inverts it. You register **one catch-all route**. Any URL no page
file claims is sent to the backend, which answers with a page descriptor — or with
nothing, in which case your normal 404 renders. Adding a screen becomes a
backend-only change: no new page file, no redeploy of the frontend.

### Turning it on

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  extends: ['@ariyatech/dynamic-ui/nuxt'],

  dynamicUi: {
    // `layout` is only the FALLBACK — the server sends the real one per page.
    dynamicPage: { enabled: true, layout: 'dynamic-panel' },
  },

  runtimeConfig: {
    public: {
      dynamicUi: { pageResolveUrl: '/api/dynamic-page' },   // must match Laravel
    },
  },
})
```

**Off by default**, because turning it on changes what your app does with every 404.
The route is registered **last**, so every real page still outranks it — it only
ever sees URLs that would have 404'd anyway.

**If you build your own route table** in `app/router.options.ts`, the module's
registration never reaches you: `routes()` receives the scanned list and returns a
replacement, so a host that ignores the argument drops that route along with
everything else. Append it yourself:

```ts
// app/router.options.ts
import type { RouterConfig } from '@nuxt/schema'
import { dynamicPageRoute } from '#dynamic-ui-app/dynamic-page/route'

export default <RouterConfig>{
  routes: (_routes) => [
    ..._routes,
    dynamicPageRoute({ layout: 'dynamic-panel' }),   // keep it LAST
  ],
}
```

`dynamicPageRoute()` also takes `path` (narrow it to a subtree, e.g.
`/panel/:pathMatch(.*)*`, and leave the rest of the app's 404s alone), `name` and
`meta`.

**`layout` here is a fallback, not the decision.** This route is registered once and
renders every dynamic page in the app, so anything fixed here would wrap an admin
table and a customer detail page in the same shell. The backend sends `layout` on the
descriptor — it is the only side that knows which a given URL is — and the page
applies it with `setPageLayout()` on every resolve, client-side navigations included.
This option is what applies when a payload doesn't name one.

That is the whole integration. The route resolves, renders and 404s on its own.

### What the server answers with

```jsonc
{
  "page": {
    "type": "table",          // form | tabbed_form | show | table | cards | tree | html
    "title": "Products",
    "icon": "Package",
    "layout": "admin",        // which layout wraps it — the server decides
    "schema": { /* the §2/§3/§6/§7/§8 payload for this type */ },
    "dataUrl": "https://api…/admin/products",   // table | cards | tree — the ROWS
    "dataKey": "products",
    "schemaUrl": "…/products/table-data"        // alternative to inline `schema`
  }
}
```

`schema` is **not a new dialect** — it is byte-for-byte the payload that type
already has, so a resolved route renders through exactly the same component as a
hand-routed one.

A rows page names the resource's **two existing endpoints**: `dataUrl` is `index`
(the rows), and the columns arrive either inline as `schema` or as a `schemaUrl`
pointing at `index-data`. `dataUrl` is a separate key because a table schema has
never named its own rows endpoint — a hand-written page supplied it by knowing its
resource, and a resolved page cannot.

Full contract, including the Laravel side: [`NUXT_INTEGRATION.md` §10](NUXT_INTEGRATION.md).

### Three behaviours worth knowing

- **404 and "it broke" stay separate, and neither is fatal.** No page ⇒
  `<DynamicErrorPage>` (§13) renders **in place**, with the real status still set
  on the response — not a fatal `error.vue` takeover, which would unmount your
  whole app (sidebar, every open tab's state) just to say "not found". A 500 or a
  network failure reports 502 instead of 404 — collapsing the two would make a
  backend outage look like every URL in your app having been deleted. An
  unrecognised `type` counts as "no page" too: a newer backend deploying first is
  normal, and a 404 beats a blank shell.

- **The locale prefix is already stripped, and the domain is sent.** The path comes
  from `pathMatch`, not `route.path`, so `/ar/products` and `/products` both resolve
  as `/products` and your backend never has to know the app's i18n strategy. Alongside
  it go `?domain=` (the host the *user* is on — your backend can't infer it, since the
  `Host` header it sees is the API's own and under SSR the caller is the Nuxt server),
  `?locale=`, and the page's own query string.

- **`html` pages are sanitized.** Server markup goes through `sanitizeHtml()` before
  `v-html`: an allowlist of tags and attributes, every `on*` handler dropped, `style`
  and `id` dropped, and only `http(s)`/`mailto:`/`tel:` URLs kept — including the
  entity-encoded and whitespace-split spellings of `javascript:`. The payload is JSON
  a client can put anything into, so it gets the same treatment as a `background` or
  an `icon`: validated, never interpolated.

### When you need a slot or a row-action handler

The shipped route component takes no slots and emits nothing — a component rendered
by `<RouterView>` has no parent to take a slot from or emit to. If you need a
`#custom` show section, or your own handling of an `emitName` row action, write a
thin page around the component instead of using the built-in route — rendering its
own not-found state the same way (in place, not a fatal `error.vue`):

```vue
<script setup lang="ts">
import { DynamicErrorPage, DynamicPageComponent, useDynamicPage } from '@ariyatech/dynamic-ui'

const route = useRoute()
const { page, state, resolvePage, reload } = useDynamicPage()

await resolvePage('/api/dynamic-page', route.path)

function onAction(action) { /* your emitName handling */ }
</script>

<template>
  <DynamicPageComponent
    v-if="page"
    :page="page"
    :reload="reload"
    @dynamic-emit="onAction">
    <template #custom="{ field }">…</template>
  </DynamicPageComponent>
  <DynamicErrorPage v-else :status="state.notFound ? 404 : (state.status ?? 502)" @action="onAction" />
</template>
```

`<DynamicPageComponent>` is also usable on its own, anywhere — it is just a
renderer. Pass it a descriptor you fetched however you like.

---

## 7b. Dashboards

A `dashboard` dynamic page (or a host-routed `{ "dashboard": … }` response) renders
KPI tiles plus a 12-column widget grid, entirely from the backend's description. The
full contract is [`NUXT_INTEGRATION.md` §12](./NUXT_INTEGRATION.md#12-dashboards-dynamicdashboard).

```vue
<DynamicDashboardComponent :dashboard="schema" :reload="reload" />
```

A §10 `dashboard` page needs nothing — `DynamicPageComponent` wires it, `reload`
included, so polling works out of the box.

Five widget types — `chart`, `list`, `table`, `html`, `calendar` — and eight chart
kinds: line, area, bar, stacked bar, horizontal bar, donut, pie, radial.

**There is no charting dependency.** Every plot is plain SVG and CSS. That is also
why the kind list is closed: a backend can only ask for a shape the panel can draw,
rather than naming one and having the widget silently vanish. If you need something
else, the maths is exported (`plotPoints`, `smoothPath`, `arcSlices`, …) and an
`html` widget will render whatever you draw yourself.

Three things to know before you build one:

- **`width` is a fraction** (`half`, `two_thirds`, …), not a column count — the grid
  is 12 columns on desktop and 1 on mobile, and the backend cannot see which.
- **A `null` in a series is a gap, not a zero.** The line breaks across it, and a
  series with any gap gets no area fill: closing the shape across a gap would fill
  under data that does not exist.
- **`refreshInterval` pauses while the tab is hidden** and fires once on focus, so a
  dashboard left open overnight is current the moment it is looked at again.

A `table` widget carries a §6.2 `ShowTableSection` **verbatim** and is rendered by
the show page's own table component — so badge columns, money cells, image cells,
row tints and remote sorting behave identically on both screens. For a table that
filters and pages, link to a `table` dynamic page instead of embedding it.

---

## 8. The panel shell & page header

Beyond the auto-imported `Dui*` components (§2.6), `PageTitle` is the standard
**section header** for a table page: title, description, an optional section icon,
and the create / filter / export action buttons — plus removable **active-filter
chips**. Pass `filters` + `tableColumns` (the store's `tableFilters` and column
meta) so the chips render and clear in place.

```vue
<PageTitle
  :page-title="t('doctors.title')"
  :page-description="t('doctors.subtitle')"
  icon="stethoscope"
  :create-button-title="t('common.create')"
  :export-url="exportUrl"
  :filters="store.tableData.filters.tableFilters"
  :table-columns="store.tableColumns"
  @add-button-clicked="create"
  @filter-button-clicked="openFilters"
  @export="onExport" />
```

Emits `addButtonClicked`, `filterButtonClicked`, `export`. It consumes
`useTableExport` + `BaseButton` from the library and translates via the host
context; the `#actions` slot injects extra buttons next to the built-ins.

Other standalone helpers:

- `FormPageTopButtons` — emits `submitButtonClicked`; uses `navigateBack()` for Back.
- `LanguagesTapSelector` — takes a **`languages` prop** (no auth store):
  `<LanguagesTapSelector v-model="lang" :languages="available" />`.
- `BaseModal`, `BaseBadge`, `BaseErrorMessage`, `LucideIcon` — shared primitives.

---

## 9. Notifications & push (FCM)

Two components, dumb + smart:

**`NotificationList`** is presentational — the **page** owns fetching and the read
action; the component renders items, emits `markAll` / `markRead`, and opens each
notification's deep-link on click.

```vue
<NotificationList :items="items" :loading="loading"
  @mark-all="markAll" @mark-read="markRead" />
```

**`NotificationsBell`** is the top-bar bell: unread badge, dropdown, "mark all
read", per-item deep-link, and an optional "enable push" button. It fetches
through the injected `http`, so the **host supplies the endpoints as props**
(rather than a portal/API catalogue baked in):

```vue
<NotificationsBell
  :has-auth="isLoggedIn"
  :list-url="apis.notifications.index"
  :mark-all-url="apis.notifications.markAllRead"
  :mark-read-url="apis.notifications.markRead"
  :register-device-url="apis.notifications.registerDevice"
  :firebase-config="runtimeConfig.public.firebase"
  view-all-to="/notifications"
  align="end" />
```

| Prop | Default | Notes |
|---|---|---|
| `hasAuth` | `true` | Host gate — renders + fetches only when true. |
| `listUrl` | – | GET; response read as `notifications.data ?? notifications ?? data`. |
| `markAllUrl` | – | POST — marks everything read. |
| `markReadUrl` | – | POST template; `:notification_id` is substituted. |
| `registerDeviceUrl` | – | POST `{ device_token }` — enables push (see below). |
| `firebaseConfig` | – | When absent/empty, the "enable push" button is hidden. |
| `viewAllTo` | `/notifications` | `navigate()` target for "View all". |
| `align` | `end` | Which edge the panel aligns to. `start` for a sidebar-edge bell (opens toward the content). |
| `side` | `bottom` | Which way the panel opens. **`top` for a bell in `DuiSidebar`'s `#footer-controls`** — the default drops it off the bottom of the viewport. |

A bell in the sidebar footer therefore wants both:

```vue
<template #footer-controls>
  <NotificationsBell side="top" align="start" … />
</template>
```

**Push is optional.** Omit `firebase-config` and the bell is list-only. When
supplied it uses the FCM helpers, which need `firebase` installed and the
`/firebase-messaging-sw.js` worker served (see §2.7). The device token is POSTed
to `register-device-url` on load (if already permitted) and right after the user
enables push — so notifications work on the **first** session, not only after the
next login.

**FCM helpers** (exported for your own wiring): `enableFcm(cfg)` (user-gesture:
prompt + token), `getFcmTokenIfPermitted(cfg)` (silent, never prompts),
`initFcmForeground(cfg, notify?)` (foreground messages → in-app list + toast),
`registerFcmSw()` (register + await activation), plus reactive `fcmToken`,
`fcmPermission`, `fcmNotifications`, `fcmUnreadCount`, `addNotification`,
`markAllRead`.

> **Why register the SW and await activation?** `getToken()` calls
> `pushManager.subscribe()`, which needs an **already-activated** worker — a
> freshly-registered one is still "installing" on the first call, so the token
> silently comes back empty. `registerFcmSw()` caches one registration on a
> dedicated push scope (so it doesn't clobber your `/sw.js`) and resolves only
> once it's active.

---

## 10. Maps

`MapPicker` / `MapView` use the Google Maps JS API (host supplies
`config.googleMapsApiKey`, sourced by the layer from
`runtimeConfig.public.dynamicUi.googleMapsApiKey`); `MapPickerFree` /
`MapViewFree` are the keyless **Leaflet/OpenStreetMap** fallback loaded from CDN
via `useLeaflet`. The two pickers share a `{ lat, lng } | null` `v-model`;
`MapView` is the read-only tracker (`store` / `destination` / live `driver` pins).

```vue
<!-- pick a point: Google when keyed, free OSM otherwise -->
<MapPicker v-if="hasKey" v-model="point" height="240px" />
<MapPickerFree v-else v-model="point" height="240px" />
```

---

## 11. Public API reference

**Plugin / DI:** `createDynamicUI`, `useDynamicUi`, `DYNAMIC_UI_KEY`; types
`DynamicUiServices`, `DynamicUiContext`, `DynamicUiHttp`, `DynamicUiHttpOptions`,
`DynamicUiNotifier`.

**Form components:** `DynamicFormComponent`, `DynamicFormContainer`,
`DynamicFormInput`, `DynamicTabbedFormComponent`, `BaseInput`, `BaseSelect`,
`BaseToggle`, `BaseColorSelector`, `BaseImageInput`, `BaseTextEditor`,
`BaseMapInput`, `BaseOrderableList`, `BaseRating`, `BaseTagsInput`, `BaseRange`,
`BaseSignaturePad`, `BaseEmojiInput`, `BaseListInput`, `BaseButton`, `GoogleSignInButton`,
`FormPageTopButtons`,
`LanguagesTapSelector`.

**Table components:** `BaseTable`, `BasePaginator`, `BaseFilters`,
`DynamicTableRow`, `TableFilterModal`, `DynamicDeleteModal`, `PageTitle`.

**Cards components:** `DynamicCardGrid`, `DynamicCard` — the same `table_data`,
rendered as cards (§5).

**Tree components:** `DynamicTreeComponent` (+ `TREE_CONTEXT`, type `TreeContext`).
Named `…Component` because `DynamicTree` is the schema **type**, same as
`DynamicShowComponent`.

**Show components:** `DynamicShowComponent`.

**Dashboard components (§12):** `DynamicDashboardComponent` — the one a host
renders — plus `DashboardStatCard`, `DashboardWidgetCard`,
`DashboardWidgetComponent`, `DashboardList`, `DashboardCalendar`,
`DashboardChart`, `DashboardLineChart`, `DashboardBarChart`, `DashboardArcChart`
for a host laying out its own dashboard. Every chart is plain SVG/CSS — there is
no charting dependency.

**Error page (§13):** `DynamicErrorPage` — the branded 404/403/401/5xx screen. It
emits `action` (`"home"` | `"retry"` | `"login"`) and never redirects itself;
only the host knows where its login lives.

**Base components:** `BaseBadge`, `BaseDivider`, `BaseErrorMessage`, `BaseModal`,
`LucideIcon`, `DynamicCell` (the shared `display_type` renderer used by rows, cards
and tree nodes), `StarRating` (gold stars out of `max` — shared by the rating input,
the `rating` cell and the `rating` show field).

**Map components:** `MapPicker`, `MapView`, `MapPickerFree`, `MapViewFree`,
`MapTracker`.

**Notification components:** `NotificationList`, `NotificationsBell`.

**Nuxt-tier composables (auto-imported):** `useDark`, `usePlatform` — the
resolved platform brand (`name`, `icon`, `favicon`, `theme`, `themeColor`) with
the light/dark variants already picked. It reads the plugin's state and never
re-requests.

**Composables:** `useDynamicForm`, `useFormDataConverter`, `useTableData`,
`useDynamicShow` (+ `SHOW_ACTION`), `useTableExport`, `useInputValidator`,
`useModal`, `useGoogleMaps` (+ `parseLatLng`), `useLeaflet`, `useDragOrder`
(the drag engine behind the tree and the orderable list; types `DropPosition`,
`DropTarget`, `UseDragOrderOptions`).

**Utils:** `extractLaravelErrors`, `formatDate`, `notificationLink` /
`isExternalNotificationLink`; cell helpers `badgeStyle`, `brParts`, `buildRowLink`,
`getActions`, `isExternalLink`, `linkTemplate`, `toInternalPath`; tree helpers
`buildTree`, `searchTree`, `idsToDepth`, `isAncestor`, `findNode`, `collectIds`
(+ type `TreeSearchResult`); brand helpers `themeCss`, `themeCssVars`,
`hexToChannels`, `THEME_PRESETS`, `themePreset`, `themePresetNames`,
`DEFAULT_PANEL_THEME`, `platformIcon`, `platformFavicon`, `platformThemeColor`;
chart maths `plotPoints`, `smoothPath`, `areaPath`, `arcSlices`, `valueBounds`,
`alignSeries`, `colorAt`, `chartColor`, `formatValue`, `CHART_PALETTE` (+ types
`PlotPoint`, `ArcSlice`, `ValueBounds`).

**Push notifications (FCM):** `enableFcm`, `getFcmTokenIfPermitted`,
`initFcmForeground`, `registerFcmSw`, `fcmToken`, `fcmPermission`,
`fcmNotifications`, `fcmUnreadCount`, `addNotification`, `markAllRead`; type
`AppNotification`.

**PWA install:** `deferredInstallPrompt`, `isAppInstalled`, `isStandalone`,
`isIos`; type `BeforeInstallPromptEvent`.

**Types:** everything in `IDynamicForm` (incl. `SelectInputOption`, `isContainer`),
`SearchableTable` (incl. `TableColumns`, `TableColumn`, `ITableColumns`),
`DynamicShow`, `DynamicPage`, `DynamicDashboard` (incl. `DashboardStat`,
`DashboardWidget`, `ChartKind`, `isDashboardWidget`), `DynamicPlatform`,
`DynamicSidebar`, and `AvailableLanguage`.

### `useDynamicForm()` returns
`dynamicFormData`, `tabbedFormData`, `formState`
(`{ formData, errors, isLoading, isSubmitting, uploadProgress }` — `uploadProgress`
is `0-100` while a file-carrying submit is uploading, `null` otherwise; see §2.3 for
wiring a host adapter that reports it), `redirectChoices` (non-null
while the §2.15 destination prompt is open), `fetchFormConfig(url)`,
`setFormConfig(schema)`, `submitForm()`, `resolveRedirect()`,
`chooseRedirect(url | null)`, `validateForm()`, `setErrors(e)`,
`initializeFormData(schema)`.

### `useFormDataConverter()` returns
`convertToNested`, `convertToFlat`, `convertToNestedDeep`, `containsFile(data)`,
`toFormData(data)` (nested→`FormData` with bracket notation, `File`s as files).

### `useTableData(seed)` → `{ totalPages, totalItems, filters }`
`filters = { per_page, current_page, sort_column, sort_direction, tableFilters[] }`.

---

## 12. Theming

Components use Tailwind utilities plus a set of component classes — `ui-input`,
`ui-input--error`, `ui-btn`, `ui-btn--primary|secondary|danger|success`,
`ui-page-title`, `table-header`, `card` — all defined in
[`assets/css/`](./assets/css). The layer registers that sheet as
`tailwindcss.cssPath`, so a Nuxt consumer gets it for free; don't set `cssPath` in
your own `nuxt.config` or you'll shadow it.

The **look** — inputs, buttons, tables — is chosen by the server, not by an import:
`uiTheme` on the platform payload picks one of `vibrant` (default), `soft`, `minimal`,
`material`, `laravel`, `shadcn` or `fluent` at runtime (NUXT_INTEGRATION.md §11.11). All seven ship in
`main.css`, each scoped under `[data-dui-ui="<name>"]`, which the layer sets on
`<html>` during SSR. Each implements the same class contract (`wiki/Theming.md`).

### Brand colours from the server

Branding can come from the backend instead of being fixed at deploy — one **public**
endpoint (`dynamicUi.platformUrl`, e.g. `/api/platform` — no default; unset, nothing is requested) carrying the platform's
name, icon, favicon and colours:

```jsonc
{ "platform": {
    "name": "Acme Clinic", "icon": "/storage/logo.png", "favicon": "/storage/favicon.png",
    "theme": { "primary": "#f04888", "primaryLight": "#f472a6", "primaryDark": "#be2864" } } }
```

`plugins/dynamic-platform.ts` fetches it once and applies it through `useHead` — a
`<style>` in the SSR'd HTML, not `setProperty` after hydration, so there is no flash of
the fallback palette. It **fails open**: a missing endpoint or a malformed colour leaves
the hooks below exactly as they are.

Public and unauthenticated on purpose: the login screen has to be branded before a
session exists, and branding is per-tenant where a session is per-user — so it is
cacheable in a way session data never is. Full contract:
`NUXT_INTEGRATION.md` §11.

Sent colours are validated (`#rgb` / `#rrggbb` only) and an **unset shade is omitted
rather than emptied** — `--dui-primary: ;` would resolve to `unset`, not to the fallback.

### Brand colours

Accents come from the Tailwind `primary` scale (`bg-primary`, `text-primary`,
`primary-dark`, …), declared in [`tailwind.config.ts`](./tailwind.config.ts) and
driven by the `--c-primary*` CSS variables in `assets/css/_theme.css`.

**To rebrand, set the `--dui-*` hooks in your own CSS** — nothing else, and no
Tailwind config change:

```css
/* app/assets/css/main.css */
:root {
  /* RGB channels, so opacity modifiers (bg-primary/10) keep working. */
  --dui-primary: 240 72 136;        /* #F04888 — primary.DEFAULT */
  --dui-primary-light: 243 109 160; /* #F36DA0 — primary.light */
  --dui-primary-dark: 217 18 93;    /* #D9125D — primary.dark */

  /* Non-scale contexts: inline SVG fills + NuxtLoadingIndicator. */
  --dui-svg-primary: #f04888;
  --dui-color-primary: #f04888;
  --dui-color-primary-light: #f36da0;
}
```

Do **not** override `--c-primary*` / `--svg-primary` directly. The layer declares
those inside `@layer base`, which Tailwind v3 flattens to plain CSS (it is not a
native cascade layer), so your `:root {}` would only win if your sheet were
injected later — and you don't control that, because the layer owns `cssPath`.
Worse, the layer's `.dark {}` out-specifies a bare `:root {}`, so a brand that won
in light mode would silently revert in dark mode.

The `--dui-*` hooks sidestep the fight: the layer only ever *reads* them, never
declares them, so any value you set wins at any specificity in any order. Dark mode
chains `--dui-dark-*` → `--dui-*` → built-in, so the six variables above cover both
modes; add `--dui-dark-primary` (and friends) only where dark must diverge from
your own light brand.

`@nuxtjs/tailwindcss` discovers a `tailwind.config.*` in every layer and merges
them, host last — so you inherit the `primary` scale, the runtime safelist,
`darkMode: "class"` and the `tailwindcss-rtl` plugin automatically. Two gotchas:

- Merged `plugins` and `safelist` arrays are **concatenated, not overridden** —
  re-declaring `tailwindcss-rtl` registers it twice.
- Your `content` globs don't need to cover `dynamic-ui/`; the layer declares its
  own (absolute) globs.

---

## 12b. Encryption

Optional encryption of API traffic on top of HTTPS, for when something between the browser and the
API can read HTTPS, such as a CDN. **Off until a key is set, and removing it restores everything.**

```bash
php artisan dynamic-ui:encryption-keys   # once: it prints both keys as a pair
```

```env
DYNAMIC_UI_ENCRYPTION_PRIVATE_KEY=...              # Laravel. Secret.
NUXT_PUBLIC_DYNAMIC_UI_ENCRYPTION_PUBLIC_KEY=...   # Nuxt. Safe to ship to browsers.
```

The library's own requests need nothing else. An admin then picks what to encrypt (text, uploads,
hiding API paths) on the settings screen, with no rebuild. For a host's own `ofetch` client, add the
hooks after whatever attaches the token, keep tokens in `useAuthToken()`, and list signed-in pages:

```ts
const encryption = useEncryptionHooks();

ofetch.create({
  onRequest: [addTokenAndLocale, encryption.onRequest],
  onResponse: [encryption.onResponse],
});

// nuxt.config.ts → runtimeConfig.public.dynamicUi
clientOnlyHosts: ["panel.example.com"], clientOnlyPaths: ["account"],
```

While a key is set, tokens live in `localStorage` and those pages render in the browser, so a token
never crosses a CDN in the open. Set a token expiry on the backend, because `localStorage` outlives
the browser session. This is not end-to-end encryption: the API reads everything.

The full guide is `wiki/Encryption.md`, and the wire format is `NUXT_INTEGRATION.md` §17.

## 13. Architecture

The package is split in two tiers, and the boundary is **enforced, not
aspirational**:

| | `core/` | `app/` |
|---|---|---|
| **Contains** | forms, tables, show, base inputs, maps, notifications, utils | plugins, `Dui*` components, `useDark()`, example layout |
| **Imports** | Vue only — never `#app`, `useRuntimeConfig`, `NuxtLink` | Nuxt freely |
| **Runs in** | any Vue 3 + Vite app, and Nuxt | Nuxt only |
| **Reached via** | the `@ariyatech/dynamic-ui` alias | Nuxt auto-imports |

Anything host-specific that `core/` needs (a Maps key, the translate function,
notification endpoints) arrives through **props or the injected context** rather
than a framework global — that is what keeps tier 1 framework-free. The Nuxt layer
(`app/`) is the glue that fills the context from `$i18n`/`$toast`/`navigateTo` and
registers the shell.

Two rules keep the tiers honest, and both are cheap to check in review:

```bash
# core/ must never import a framework
grep -rE "useRuntimeConfig|NuxtLink|from ['\"]#" core/

# core/ must import what it uses — no reliance on Nuxt auto-imports
grep -rLE "from ['\"]vue['\"]" $(grep -rlE "\b(ref|computed|watch)\s*\(" core/)
```

See [`HOW_IT_WORKS.md`](./HOW_IT_WORKS.md) for the internals and
[`NUXT_INTEGRATION.md`](./NUXT_INTEGRATION.md) for the exact JSON contract your
backend must emit.

---

## 14. Releasing & upgrading

There is **no build step** — Nuxt compiles the sources in place, which is why a
fix ships as a tag.

**Cut a release** in the `dynamic-ui` repo:

```bash
# bump "version" in package.json, commit, then:
git tag 1.1.0 && git push origin main --tags
```

Tags are **unprefixed** and match `package.json` → `version` exactly (`1.0.0`, not
`v1.0.0`), so the pinned ref and the installed version always read the same.

**Upgrade a consumer** — move the pinned ref and re-prepare:

```bash
pnpm add "github:Ariya-Tech-Net/DynamicUI-Nuxt#1.1.0"
pnpm nuxt prepare
```

Pin a **tag, never a branch**: `#main` re-resolves on every fresh install, so two
developers can silently build different code.

Only the paths in `package.json` → `files` are packed into a consumer's
`node_modules`. If you add a top-level directory to the layer, add it there too or
it will silently be missing downstream.

**Develop against a live app** — point `extends` at a local path; edits hot-reload
as if the files were in the app:

```ts
extends: ["../dynamic-ui"],   // or "./dynamic-ui" while vendored in-repo
```

### What is safe to change

`core/` is the public API surface — its exports are imported by path
(`@ariyatech/dynamic-ui/composables/useDynamicForm`), so **moving a file is a
breaking change** even if `index.ts` still re-exports it. The `app/` tier is
additive: new `Dui*` components and plugins reach consumers on upgrade without any
config change — which also means a rename there breaks their templates.

---

## 15. Claude Code skills

This repo includes **Claude Code skills** (`.claude/skills/`) — structured prompts
that teach [Claude Code](https://docs.anthropic.com/en/docs/claude-code) how to
perform repo-specific tasks correctly. When Claude Code is opened in this directory
it loads the skills automatically. You can invoke them by name with the `/` command
or just describe what you want and Claude will match the right skill.

### Available skills

| Skill | Trigger | What it does |
|---|---|---|
| **`release`** | `/release`, or "bump the version", "push 1.1.x" | Bumps `package.json`, updates `CHANGELOG.md`, commits, tags **unprefixed** (`1.1.4`), and pushes. |
| **`using-dynamic-ui`** | `/using-dynamic-ui`, or "how do I render a form/table" | Explains how to install, extend, and wire the layer in a host Nuxt app — setup, HTTP adapter, forms, tables, show pages, trees. |

### How it works

Each skill lives in its own directory under `.claude/skills/` with a `SKILL.md`
file. The frontmatter (`name`, `description`) tells Claude when to activate the
skill. The body is the instruction set Claude follows.

```
.claude/
└── skills/
    ├── release/
    │   └── SKILL.md        # release checklist (version bump → tag → push)
    └── using-dynamic-ui/
        └── SKILL.md        # integration guide for host apps
```

### Writing your own skill

Create a new directory under `.claude/skills/` with a `SKILL.md`:

```markdown
---
name: my-skill
description: One-line description of when this skill should activate.
---

# Instructions for Claude

Step-by-step instructions Claude will follow when the skill is invoked.
```

The `description` field is what Claude uses to decide whether a user's request
matches the skill, so make it specific. See the
[Claude Code docs](https://docs.anthropic.com/en/docs/claude-code) for the full
skill authoring guide.
