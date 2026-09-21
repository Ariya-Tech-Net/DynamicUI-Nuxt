import { defineNuxtPlugin, navigateTo, useRouter, useRuntimeConfig } from "#app";
import { createDynamicUI, formatDate } from "@ariyatech/dynamic-ui";
import type { DynamicUiHttp } from "@ariyatech/dynamic-ui";
import { xhrUpload } from "@ariyatech/dynamic-ui/utils/xhrUpload";

/**
 * Wires the framework-agnostic `core/` library to the host's Nuxt services: an
 * HTTP client, @nuxtjs/i18n, a toast sink and the router. `core/` contains no Nuxt
 * imports; this file is the only place the two meet.
 *
 * ── Supplying the HTTP client ────────────────────────────────────────────────
 * Most apps need authenticated requests (bearer token, locale header, refresh on
 * 401), and that logic belongs to the host, not to this package. So the host may
 * provide its own adapter from any plugin:
 *
 *     // app/plugins/dynamic-ui-http.ts
 *     export default defineNuxtPlugin(() => ({
 *       provide: { dynamicUiHttp: (url, o) => usePanelAPI(o?.contentType).api(url, o) },
 *     }))
 *
 * `$dynamicUiHttp` is read LAZILY, inside the adapter, rather than captured here:
 * a layer's plugins run before the host's, so at install time the host's plugin
 * has not executed yet and `nuxtApp.$dynamicUiHttp` is still undefined. Resolving
 * it per-request sidesteps the ordering problem — the same reason `notify` below
 * reaches for `$toast` on every call.
 *
 * Without a host adapter the library still works: it falls back to plain `$fetch`
 * against `runtimeConfig.public.dynamicUi.apiBase`, which is enough for public
 * (unauthenticated) forms.
 */
export default defineNuxtPlugin({
  name: "dynamic-ui",

  setup(nuxtApp) {
    const cfg = ((useRuntimeConfig().public as any).dynamicUi ?? {}) as Record<string, string>;
    const i18n: any = nuxtApp.$i18n;

    const fallbackHttp: DynamicUiHttp = (url, o = {}) => {
      // Never set Content-Type for multipart: the browser must append the
      // multipart boundary itself, and an explicit header would clobber it.
      const isMultipart = o.contentType === "multipart/form-data";

      // A real upload percentage needs XMLHttpRequest — $fetch has no
      // upload-progress hook. Only take this path when the caller actually
      // wants progress (a file-carrying submit); every other request still
      // goes through $fetch below.
      if (isMultipart && o.onUploadProgress) {
        const resolvedUrl = /^https?:\/\//.test(url)
          ? url
          : `${(cfg.apiBase || "").replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`;
        return xhrUpload({
          url: resolvedUrl,
          method: o.method,
          body: o.body,
          headers: o.headers,
          onUploadProgress: o.onUploadProgress,
        }) as any;
      }

      return $fetch(url, {
        // Absolute URLs (a schema's `submitLink`, `search_url`, …) pass through
        // untouched; bare paths resolve against the configured API base.
        baseURL: /^https?:\/\//.test(url) ? undefined : cfg.apiBase || undefined,
        method: o.method as any,
        body: o.body,
        query: o.query,
        responseType: o.responseType as any,
        headers: {
          ...(o.contentType && !isMultipart ? { "Content-Type": o.contentType } : {}),
          ...o.headers,
        },
      }) as any;
    };

    nuxtApp.vueApp.use(
      createDynamicUI({
        http: (url, o = {}) => {
          const hostHttp = (nuxtApp as any).$dynamicUiHttp as DynamicUiHttp | undefined;
          return (hostHttp ?? fallbackHttp)(url, o);
        },

        config: {
          googleMapsApiKey: cfg.googleMapsApiKey || "",
          mapQuery: cfg.mapQuery || "",
          forceAriyaLogo: Boolean(cfg.forceAriyaLogo),
          // `.value` because @nuxtjs/i18n exposes a ref; read lazily via the
          // getter so switching language re-formats numbers without a reload.
          get locale() {
            return (i18n?.locale?.value as string) || "";
          },
        },

        t: (key) => (i18n ? i18n.t(key) : key),

        // Resolve $toast lazily — vue3-toastify may load after this plugin, so
        // capturing nuxtApp.$toast now could make notify a silent no-op.
        notify: {
          success: (m: string) => (nuxtApp.$toast as any)?.success?.(m),
          error: (m: string) => (nuxtApp.$toast as any)?.error?.(m),
        },

        navigate: (to) => {
          try {
            const url = new URL(to, window.location.origin);
            if (url.origin === window.location.origin) {
              return navigateTo(url.pathname + url.search + url.hash);
            }
          } catch {}
          return navigateTo(to, { external: true });
        },
        navigateBack: () => useRouter().back(),
        loadLocaleMessages: (code) => i18n?.loadLocaleMessages?.(code),
        formatDate,
      }),
    );
  },
});
