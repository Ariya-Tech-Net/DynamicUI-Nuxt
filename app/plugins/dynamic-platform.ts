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
 * ── Why it fails open ───────────────────────────────────────────────────────────
 * Every part of this is optional by design. `assets/css/_theme.css` already resolves
 * every `--dui-*` hook to a built-in palette when undefined, and `<AppSplash>` /
 * `<DuiSidebar>` already take their name and logo as props. So a missing endpoint, a
 * 500, or a malformed colour must leave the app looking exactly as it did before —
 * never blank, never half-branded. Nothing here throws.
 */
export default defineNuxtPlugin({
  name: "dynamic-platform",

  async setup(nuxtApp) {
    const cfg = ((useRuntimeConfig().public as any).dynamicUi ?? {}) as Record<string, string>;
    const url = cfg.platformUrl || "/api/platform";

    // `useState` rather than a module-scope variable: it transfers the payload from
    // server to client, so the browser does not re-request what SSR already fetched.
    const platform = useState<DynamicPlatform | null>("dui-platform", () => null);

    if (!platform.value) {
      // The host's adapter when it exists, else plain `$fetch` against `apiBase` — the
      // same precedence `plugins/dynamic-ui.ts` applies. Read off `nuxtApp` rather than
      // through `useDynamicUi()`, which is an inject() and has no component instance to
      // resolve against in a plugin. This endpoint is public, so the bare-$fetch path is
      // fully sufficient when a host adapter has not registered yet.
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
        platform.value = (response as any)?.platform ?? (response as any) ?? null;
      }
      catch {
        // Fails open: the CSS fallbacks and the host's own props still apply.
        platform.value = null;
      }
    }

    const brand = platform.value;
    if (!brand) {
      return;
    }

    const css = themeCss(brand.theme);
    // VALIDATED, not trusted: these are URLs from a JSON payload heading for an HTML
    // sink. `iconImageSrc()` is the single place that decides what counts as an image
    // source — the `//evil.host` and `javascript:` rules live there and must not be
    // re-derived here (see CLAUDE.md).
    const favicon = iconImageSrc(brand.favicon);

    useHead({
      // `id` so a republish replaces this tag rather than stacking another one.
      style: css ? [{ id: "dui-theme", innerHTML: css }] : [],
      link: favicon ? [{ rel: "icon", href: favicon }] : [],
      // A TEMPLATE, not a title: pages set their own (PageTitle writes document.title),
      // and this only supplies the suffix when they do not.
      titleTemplate: brand.name ? (title?: string) => (title ? `${title} · ${brand.name}` : brand.name!) : undefined,
    });
  },
});
