import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// ============================================================================
// @ariyatech/dynamic-ui — Nuxt layer entry point.
//
// Consumers install the package, then extend its `/nuxt` subpath:
//
//   pnpm add "git+ssh://git@gitlab.com/ariya-projects/dynamicui/nuxt.git#1.0.0"
//
//   export default defineNuxtConfig({
//     extends: ["@ariyatech/dynamic-ui/nuxt"],  // or "./dynamic-ui" when vendored
//   })
//
// The subpath matters: `exports["."]` maps to core/index.ts so that
// `import type { DynamicUiHttp } from "@ariyatech/dynamic-ui"` resolves. That
// file re-exports .vue SFCs, and jiti cannot load an SFC while reading a layer's
// config — so extending the bare name fails with `Unknown file extension ".vue"`.
// `exports["./nuxt"]` maps to this file, which is what a layer must resolve to.
//
// Everything below is additive: Nuxt deep-merges each layer's config into the
// host's, and the host always wins on conflicts. See README.md § "Using it in
// another project".
//
// Two tiers live in this package:
//   core/  — pure Vue. No `#app`, no useRuntimeConfig, no NuxtLink. Reached
//            through the `@ariyatech/dynamic-ui` alias declared below.
//   app/   — the Nuxt bindings (plugins, layouts, and the Dui* components).
//            Nuxt auto-scans a layer's app/plugins + app/layouts; components and
//            composables are registered explicitly in ./module.ts, because a host
//            that sets its own `components.dirs` would otherwise shadow them.
// ============================================================================

// POSIX separators: these strings are handed straight to Vite's alias resolver and
// to @nuxtjs/tailwindcss, both of which treat `\` as an escape rather than a path
// separator. `join` would hand back backslashes on Windows.
const currentDir = dirname(fileURLToPath(import.meta.url)).replace(/\\/g, "/");
const layerPath = (segment: string) => join(currentDir, segment).replace(/\\/g, "/");

export default defineNuxtConfig({
  // Absolute paths throughout: these strings are merged into the HOST's config,
  // where a relative path would resolve against the host's rootDir, not ours.
  modules: ["@nuxtjs/tailwindcss", layerPath("./module.ts")],

  // Shown by client-only pages until the app has started (§17.6). Nothing else uses it.
  spaLoadingTemplate: layerPath("./app/spa-loading-template.html"),

  alias: {
    // Deep imports resolve too — Vite alias does prefix matching, so
    // `@ariyatech/dynamic-ui/composables/useDynamicForm` → `<layer>/core/composables/…`,
    // and the bare specifier lands on `core/index.ts`.
    "@ariyatech/dynamic-ui": layerPath("./core"),

    // The Nuxt tier, for the few things a host imports by hand rather than getting
    // auto-imported — today just `dynamicPageRoute()` for a hand-built
    // `router.options.ts`. A `#`-prefixed key on purpose: the alias above is a
    // PREFIX match, so `@ariyatech/dynamic-ui/app/…` would resolve to
    // `<layer>/core/app/…` and fail depending on which alias Vite tested first.
    // `#dynamic-ui-app` can't collide with it at all.
    "#dynamic-ui-app": layerPath("./app"),
  },

  tailwindcss: {
    // This sheet owns the `@tailwind` directives AND the library's component
    // classes (.ui-input, .ui-btn--*, .card, .table-*, …). Declaring it as
    // `cssPath` stops @nuxtjs/tailwindcss injecting a second, bare tailwind.css.
    // A host that needs its own entry sheet should @import this one from it.
    cssPath: layerPath("./assets/css/main.css"),
  },

  runtimeConfig: {
    public: {
      // The layer's own config namespace, so it never collides with a host key.
      // Read by app/plugins/dynamic-ui.ts and handed to core through the injected
      // `config` service. A host can override any of these in its own nuxt.config.
      //
      // Every process.env name below is also listed in module.ts → DYNAMIC_UI_ENV_KEYS,
      // which warns at dev/build start about the ones nothing set. Add a key here and
      // it goes there too, or the warning silently stops covering the whole surface.
      dynamicUi: {
        /** Base URL prepended to relative request paths by the fallback $fetch adapter. */
        apiBase: process.env.NUXT_PUBLIC_DYNAMIC_UI_API_BASE || "",
        /**
         * The version of the package's public API this build calls (§19): an
         * unversioned `platformUrl` / `pageResolveUrl` (`…/api/platform`) is pinned
         * to it (`…/api/v1/platform`); a url that already names a version is used
         * as written. `""` sends the urls unchanged.
         */
        apiVersion: process.env.NUXT_PUBLIC_DYNAMIC_UI_API_VERSION ?? "v1",
        /**
         * Where the catch-all route asks "what page is this URL?" (§10). Runtime
         * config rather than a module option because it is an ENDPOINT — it can
         * differ per deploy, while whether the route exists at all is a build-time
         * decision (see `dynamicUi.dynamicPage.enabled` in module.ts).
         *
         * No default (1.18.0): unset means the catch-all never asks anyone and every
         * unmatched URL is a plain 404. A guessed `/api/dynamic-page` sent a request
         * per unknown URL to an endpoint most hosts never registered.
         */
        pageResolveUrl:
          process.env.NUXT_PUBLIC_DYNAMIC_UI_PAGE_RESOLVE_URL || "",
        /**
         * The platform request (§11): name, icon, favicon and brand colours, from ONE
         * PUBLIC endpoint.
         *
         * Deliberately not the session request — the login screen has to be branded
         * before a session exists, and branding is per-TENANT where the session is
         * per-USER, so this response is cacheable in a way session data never is.
         *
         * No default (1.18.0): unset means no platform request at all — the app keeps
         * the built-in palette and its own props, exactly as a failed request would,
         * minus the request. A guessed `/api/platform` 404'd on every app start in
         * every host that never implemented §11.
         */
        platformUrl:
          process.env.NUXT_PUBLIC_DYNAMIC_UI_PLATFORM_URL || "",
        /**
         * The preset painted into the `--dui-default-*` tier when the platform
         * response carries no colours (§11.8). `""` paints none, leaving the
         * library's legacy palette.
         *
         * A separate TIER, not a default value for the brand: it sits below
         * `--dui-*` in the stylesheet's chain, so it can never outrank a host's
         * own `brand.css` or a tenant's payload. See assets/css/_theme.css.
         */
        defaultTheme: process.env.NUXT_PUBLIC_DYNAMIC_UI_DEFAULT_THEME ?? "panel",
        /** Empty → MapPicker/MapView fall back to the keyless Leaflet/OSM components. */
        googleMapsApiKey: process.env.NUXT_PUBLIC_GOOGLE_MAPS_API_KEY || "",
        /** Default map centre, "lat,lng". */
        mapQuery: process.env.NUXT_PUBLIC_MAP_QUERY || "",
        /**
         * When true, AppSplash renders the ariya-tech logo regardless of the
         * `logo` prop the host app passes in — set on preview/staging deploys so
         * they're visibly distinguishable from a rebranded production build.
         */
        forceAriyaLogo: process.env.NUXT_IS_PREVIEW_MODE === "true",
        /**
         * Server transcription for voice input on dynamic forms (`->voice()` fields):
         * the backend's `dynamic-ui.voice.route`. Unset → dictation still works in the
         * languages the browser can recognise (English, Arabic); the server-only ones
         * (Kurdish) are listed as unavailable. Ticket screens do not need it — their
         * portal's `meta` carries its own URL.
         */
        voiceTranscribeUrl: process.env.NUXT_PUBLIC_DYNAMIC_UI_VOICE_TRANSCRIBE_URL || "",
        /**
         * AES-256-GCM on the library's requests and JSON responses (§17): the public
         * half of the pair from `php artisan dynamic-ui:encryption-keys`. Empty →
         * nothing is encrypted.
         *
         * Safe in public config, since it can only encrypt to the server. The private
         * half stays on the backend and must never be set here.
         */
        encryptionPublicKey: process.env.NUXT_PUBLIC_DYNAMIC_UI_ENCRYPTION_PUBLIC_KEY || "",
        // What gets encrypted is not set here: the server sends it with the platform
        // payload (§17.9), so an admin can change it with no rebuild.
        /**
         * What renders in the browser only while a key is set (§17.6), because the server
         * can no longer see who is signed in. Exact hostnames, and first path segments.
         * Set in a host's nuxt.config. Without a key these do nothing.
         */
        clientOnlyHosts: [] as string[],
        clientOnlyPaths: [] as string[],
      },
    },
  },
});
