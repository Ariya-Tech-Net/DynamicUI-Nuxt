import { defineNuxtPlugin, navigateTo, reloadNuxtApp, useRouter, useRuntimeConfig } from "#app";
import { createDynamicUI, formatDate, refreshTargets, withEncryption } from "@ariyatech/dynamic-ui";
import { usePlatform } from "../composables/usePlatform";
import { useEncryptionOptions } from "../composables/useEncryptionOptions";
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
/**
 * Act on a response's `refresh` flag (§15).
 *
 * Ordered narrowest-first and `app` LAST, because a full reload discards
 * everything in flight — including the other refreshes, if they were still
 * running. When a response asks for both, the narrow one has already happened
 * by the time the page goes.
 */
async function applyRefresh(nuxtApp: any, response: unknown): Promise<void> {
  const targets = refreshTargets(response);
  if (!targets.length || import.meta.server) return;

  // EVERY Nuxt call below goes through runWithContext, because this runs after
  // an `await` on the request: no component instance is current and no Nuxt
  // context is on the stack, so the `useNuxtApp()` that `useState` and
  // `useRuntimeConfig` reach for would throw `[nuxt] instance unavailable`.
  // Same failure the 401 handler had (see the host CLAUDE.md), and it would
  // land here on exactly the successful save this feature exists for.
  await nuxtApp.runWithContext(async () => {
    if (targets.includes("platform")) {
      await usePlatform().refresh();
    }

    if (targets.includes("session")) {
      // The session lives in the HOST's auth store, which this layer cannot
      // reach — so it is announced rather than performed, and a host that has
      // a session to refresh listens for it. Doing nothing silently would make
      // the flag look supported when it is not.
      (globalThis as any).dispatchEvent?.(new CustomEvent("dui:refresh-session"));
    }

    if (targets.includes("app")) {
      reloadNuxtApp({ persistState: false });
    }
  });
}

export default defineNuxtPlugin({
  name: "dynamic-ui",

  setup(nuxtApp) {
    const cfg = ((useRuntimeConfig().public as any).dynamicUi ?? {}) as Record<string, string>;
    const i18n: any = nuxtApp.$i18n;

    const rawFallbackHttp: DynamicUiHttp = (url, o = {}) => {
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

    // Hiding the path has to be the last step before the network, and only that step
    // knows the real base URL: this one here, and `useEncryptionHooks()` in a host client.
    const encryption = useEncryptionOptions();
    const fallbackHttp = withEncryption(rawFallbackHttp, () => ({ ...encryption(), baseURL: cfg.apiBase }));

    // §17. Wraps a lazy lookup, so `$dynamicUiHttp` is still read per request, and with
    // no key configured this is just that lookup.
    //
    // runWithContext because encrypting awaits BEFORE the adapter is called. During SSR
    // that loses the Nuxt context, and an adapter that calls useCookie() would throw
    // `[nuxt] instance unavailable`. The browser has a global fallback, so only SSR breaks.
    const transport = withEncryption(
      (url, o) => nuxtApp.runWithContext(() =>
        (((nuxtApp as any).$dynamicUiHttp as DynamicUiHttp | undefined) ?? fallbackHttp)(url, o)) as Promise<any>,
      () => ({ ...encryption(), hidePaths: false }),
    );

    nuxtApp.vueApp.use(
      createDynamicUI({
        /*
         * The host's components for server-declared `custom` fields and sections
         * (§2.13 / §6.2), read LAZILY for the same reason `$dynamicUiHttp` is:
         * layer plugins run before host plugins, so a value captured here would
         * be whatever existed before the host had a chance to register anything.
         *
         *     // app/plugins/dynamic-ui-custom.ts
         *     export default defineNuxtPlugin(() => ({
         *       provide: { dynamicUiCustomComponents: { TeethSelector, TeethChart } },
         *     }))
         *
         * Registering removes the need for a host PAGE per portal whose only job
         * was forwarding a #custom slot. A slot still wins where one is given.
         */
        customComponents: () =>
          ((nuxtApp as any).$dynamicUiCustomComponents as Record<string, unknown>) ?? {},

        http: async (url, o = {}) => {
          const response = await transport(url, o);

          // §15: a response may ask for something OUTSIDE this screen to be
          // re-fetched — the brand after a theme save, the sidebar after a
          // permission change. This is the one place every library request
          // passes through whatever adapter the host supplied, which is why the
          // flag is honoured here rather than in each caller.
          //
          // Awaited but never allowed to fail the request: the mutation already
          // succeeded, and turning a failed repaint into a failed save would be
          // a strictly worse outcome than a stale logo.
          void applyRefresh(nuxtApp, response);

          return response;
        },

        config: {
          googleMapsApiKey: cfg.googleMapsApiKey || "",
          mapQuery: cfg.mapQuery || "",
          forceAriyaLogo: Boolean(cfg.forceAriyaLogo),
          // Languages and the server/browser split default inside core; only the
          // endpoint is per-deploy.
          voice: { transcribeUrl: cfg.voiceTranscribeUrl || null },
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
        // In the ACTIVE language — the bare util formats in the runtime's locale.
        formatDate: (value: string) => (value ? formatDate(value, (i18n?.locale?.value as string) || undefined) : ""),
      }),
    );
  },
});
