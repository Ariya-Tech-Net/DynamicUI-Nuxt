import { computed } from "vue";
import { defineNuxtPlugin, useHead, useRuntimeConfig, useState } from "#app";
import { iconImageSrc, themeCss } from "@ariyatech/dynamic-ui";
import type { DynamicPlatform, IDynamicPlatformResponse } from "@ariyatech/dynamic-ui";

/**
 * Applies the platform's brand — name, icon, favicon, colours — from the public
 * `platformUrl` endpoint (NUXT_INTEGRATION.md §11).
 *
 * ── Why a head injection and not `style.setProperty` ────────────────────────────
 * The colours have to be in the document BEFORE first paint. Setting them on
 * `documentElement` from `onMounted` paints the built-in fallback palette first and
 * repaints branded a tick later — a visible flash of the wrong brand on every cold
 * load, which is the single thing this feature exists to avoid. `useHead` runs during
 * SSR, so the `<style>` ships inside the HTML that first painted.
 *
 * ── When it is requested ────────────────────────────────────────────────────────
 * ONCE PER APP START, and always from the browser too.
 *
 * The SSR fetch is what removes the flash, and its result transfers in the payload —
 * but that payload is part of the rendered HTML, so anything that serves that HTML
 * more than once (a CDN, `routeRules` with `swr`/`isr`, a prerendered route, the
 * browser's own back-forward cache) hands a second visitor a brand that was current
 * when the page was RENDERED. A tenant who changes their logo then has to wait out a
 * cache they cannot see to find out whether it worked.
 *
 * So the client re-requests on every app start, and it does so WITHOUT BLOCKING BOOT:
 * the payload value is already painted, this only corrects it. A brand that has not
 * changed costs one small request and changes nothing on screen; one that has,
 * repaints as soon as it lands, because the head below is reactive rather than a
 * snapshot taken during setup.
 *
 * A host that does not want the second request overrides this plugin the way it
 * overrides anything else in the layer: its own `app/plugins/dynamic-platform.ts`
 * wins over this one.
 *
 * ── Why it fails open ───────────────────────────────────────────────────────────
 * Every part of this is optional by design. `assets/css/_theme.css` already resolves
 * every `--dui-*` hook to a built-in palette when undefined, and `<AppSplash>` /
 * `<DuiSidebar>` already take their name and logo as props. So a missing endpoint, a
 * 500, or a malformed colour must leave the app looking exactly as it did before —
 * never blank, never half-branded. Nothing here throws, and a failed REFRESH keeps
 * whatever the app was already showing rather than blanking a working brand.
 */
export default defineNuxtPlugin({
  name: "dynamic-platform",

  async setup(nuxtApp) {
    const cfg = ((useRuntimeConfig().public as any).dynamicUi ?? {}) as Record<string, string>;
    const url = cfg.platformUrl || "/api/platform";

    // `useState` rather than a module-scope variable: it transfers the payload from
    // server to client, so the first paint in the browser is already branded.
    const platform = useState<DynamicPlatform | null>("dui-platform", () => null);

    // The host's adapter when it exists, else plain `$fetch` against `apiBase` — the
    // same precedence `plugins/dynamic-ui.ts` applies. Read off `nuxtApp` rather than
    // through `useDynamicUi()`, which is an inject() and has no component instance to
    // resolve against in a plugin. This endpoint is public, so the bare-$fetch path is
    // fully sufficient when a host adapter has not registered yet.
    const fetchPlatform = async (): Promise<DynamicPlatform | null> => {
      const hostHttp = (nuxtApp as any).$dynamicUiHttp as
        | ((u: string, o?: any) => Promise<any>)
        | undefined;

      try {
        const response: IDynamicPlatformResponse = hostHttp
          ? await hostHttp(url)
          : await $fetch(url, {
              baseURL: /^https?:\/\//.test(url) ? undefined : cfg.apiBase || undefined,
            });
        // Accept the envelope or a bare object — a host that serves this from an
        // existing settings endpoint should not have to re-wrap it.
        return (response as any)?.platform ?? (response as any) ?? null;
      }
      catch {
        // Fails open: the CSS fallbacks and the host's own props still apply.
        return null;
      }
    };

    if (!platform.value) {
      // Nothing painted yet — this one IS awaited, because rendering without it is
      // the flash of the wrong brand the whole plugin exists to prevent.
      platform.value = await fetchPlatform();
    }
    else if (import.meta.client) {
      // Already branded from the SSR payload. Re-validate in the background: a stale
      // brand is corrected within a tick, a current one costs nothing visible, and a
      // failure leaves the payload's brand exactly where it was.
      void fetchPlatform().then((fresh) => {
        if (fresh) platform.value = fresh;
      });
    }

    // REACTIVE, not a snapshot. Read once during setup, a background refresh that
    // lands after boot would update `platform` and change nothing in the document —
    // which is the whole point of making the second request.
    useHead(
      computed(() => {
        const brand = platform.value;
        const css = brand ? themeCss(brand.theme) : "";
        // VALIDATED, not trusted: these are URLs from a JSON payload heading for an
        // HTML sink. `iconImageSrc()` is the single place that decides what counts as
        // an image source — the `//evil.host` and `javascript:` rules live there and
        // must not be re-derived here (see CLAUDE.md).
        const favicon = brand ? iconImageSrc(brand.favicon) : null;
        const name = brand?.name;

        return {
          // `id` so a republish replaces this tag rather than stacking another one.
          style: css ? [{ id: "dui-theme", innerHTML: css }] : [],
          link: favicon ? [{ rel: "icon", href: favicon }] : [],
          // A TEMPLATE, not a title: pages set their own (PageTitle writes
          // document.title), and this only supplies the suffix when they do not.
          titleTemplate: name ? (title?: string) => (title ? `${title} · ${name}` : name) : undefined,
        };
      }),
    );
  },
});
