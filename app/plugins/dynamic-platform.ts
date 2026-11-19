import { versionedApiUrl } from "@ariyatech/dynamic-ui/utils/apiVersion";
import { computed } from "vue";
import { defineNuxtPlugin, useHead, useRuntimeConfig, useState } from "#app";
import {
  DEFAULT_PANEL_THEME,
  platformFavicon,
  platformThemeColor,
  themeCss,
  themePreset,
  UI_THEME_ATTRIBUTE,
  uiThemeName,
  withEncryption,
} from "@ariyatech/dynamic-ui";
import type { DynamicPlatform, IDynamicPlatformResponse } from "@ariyatech/dynamic-ui";
import { useDark } from "../composables/useDark";
import { useEncryptionOptions } from "../composables/useEncryptionOptions";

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
 * ── The default panel theme (1.10.0) ────────────────────────────────────────────
 * A tenant that sends no colours at all now still gets a coherent brand: the `panel`
 * preset (§11.8) is emitted into the `--dui-default-*` tier alongside whatever the
 * server sent.
 *
 * The TIER is the whole design. `--dui-default-*` sits BELOW `--dui-*` in the
 * stylesheet's fallback chain, so this cannot outrank the platform payload — and,
 * more importantly, it cannot outrank a host's own `brand.css`. Writing the default
 * into `--dui-*` would have put this injected `<style>` in a specificity tie with
 * every host stylesheet, later in document order, and quietly turned apps that have
 * been branded for years indigo the day they upgraded.
 *
 * Set `dynamicUi.defaultTheme` to another preset name to change it, or to `""` to
 * paint no default tier at all and keep the library's legacy palette.
 *
 * ── The UI theme (1.20.0) ───────────────────────────────────────────────────────
 * `uiTheme` picks the component LOOK (§11.11) and lands as `data-dui-ui` on `<html>`,
 * the attribute every theme file is scoped under. Set here, in the same reactive head
 * as the colours and for the same reason: during SSR, so the first paint already has
 * the right inputs and tables rather than repainting them a tick later. It is always
 * written — `uiThemeName()` resolves an absent or unknown value to the default — so
 * a `refresh: "platform"` that clears the setting returns the page to the default look
 * instead of leaving the old one stuck on `<html>`.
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
    // No fallback endpoint: unset means the host has no §11 endpoint, so nothing is
    // requested — the same outcome as a failed request, without the request.
    // Pinned to the API version the app was built for (§19).
    const url = versionedApiUrl(cfg.platformUrl || "", cfg.apiVersion);

    // `useState` rather than a module-scope variable: it transfers the payload from
    // server to client, so the first paint in the browser is already branded. The
    // same key `usePlatform()` reads, which is what lets the sidebar and the splash
    // default to this brand without a second request.
    const platform = useState<DynamicPlatform | null>("dui-platform", () => null);

    // The host's adapter when it exists, else plain `$fetch` against `apiBase` — the
    // same precedence `plugins/dynamic-ui.ts` applies. Read off `nuxtApp` rather than
    // through `useDynamicUi()`, which is an inject() and has no component instance to
    // resolve against in a plugin. This endpoint is public, so the bare-$fetch path is
    // fully sufficient when a host adapter has not registered yet.
    //
    // Encrypted when a key is set (§17). This request runs before host plugins, so the
    // host's adapter usually is not there yet, and the bare path must be covered too.
    const encryption = useEncryptionOptions();
    const bareFetch = withEncryption(
      (u, o) => $fetch(u, {
        baseURL: /^https?:\/\//.test(u) ? undefined : cfg.apiBase || undefined,
        method: o?.method as any,
        query: o?.query,
        headers: o?.headers,
      }) as Promise<any>,
      () => ({ ...encryption(), baseURL: cfg.apiBase }),
    );

    const fetchPlatform = async (): Promise<DynamicPlatform | null> => {
      if (!url) return null;
      const hostHttp = (nuxtApp as any).$dynamicUiHttp as
        | ((u: string, o?: any) => Promise<any>)
        | undefined;

      try {
        const response: IDynamicPlatformResponse = hostHttp
          ? await hostHttp(url)
          : await bareFetch(url);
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

    // The colour scheme, from the same cookie-backed state the toggle writes — so it
    // resolves identically on the server and the client, and the dark favicon does
    // not flip on hydration.
    const { isDark } = useDark();

    // Resolved ONCE, outside the reactive head below: `defaultTheme` cannot change at
    // runtime, so re-deriving it on every flush of the brand is work for nothing.
    //
    // `??` and not `||`: an explicit `""` means "paint no default tier", which is how
    // a host keeps the library's legacy palette, and `||` would silently turn that
    // back into `panel`.
    const defaultCss = themeCss(
      themePreset(cfg.defaultTheme ?? DEFAULT_PANEL_THEME),
      "default",
    );

    // REACTIVE, not a snapshot. Read once during setup, a background refresh that
    // lands after boot would update `platform` and change nothing in the document —
    // which is the whole point of making the second request.
    useHead(
      computed(() => {
        const brand = platform.value;
        const dark = isDark.value;

        // Default tier first, brand second. They are DIFFERENT custom properties, so
        // the order does not actually decide precedence — the stylesheet's fallback
        // chain does — but writing them in chain order is what stops the next reader
        // having to work that out from `_theme.css`.
        const css = `${defaultCss}${brand ? themeCss(brand.theme) : ""}`;

        // VALIDATED, not trusted: these are URLs from a JSON payload heading for an
        // HTML sink. `iconImageSrc()` is the single place that decides what counts as
        // an image source — the `//evil.host` and `javascript:` rules live there and
        // must not be re-derived here (see CLAUDE.md). `platformFavicon()` applies it
        // and picks the mode's variant.
        const favicon = platformFavicon(brand, dark);
        const themeColor = platformThemeColor(brand?.theme, dark);
        const name = brand?.name;

        return {
          // Validated to a known name, never the raw payload string — an unknown
          // name would match no theme file and leave every control unstyled.
          htmlAttrs: { [UI_THEME_ATTRIBUTE]: uiThemeName(brand?.uiTheme) },
          // `id` so a republish replaces this tag rather than stacking another one.
          style: css ? [{ id: "dui-theme", innerHTML: css }] : [],
          link: favicon
            ? [
                { rel: "icon", href: favicon, key: "dui-favicon" },
                // The home-screen icon for an installed PWA. The same asset: a
                // dedicated square export would be better, but a wrong-shaped icon
                // beats iOS falling back to a screenshot of the page.
                { rel: "apple-touch-icon", href: favicon, key: "dui-apple-icon" },
              ]
            : [],
          // The colour the browser paints its chrome (and an installed PWA its
          // splash) with, following the APP's light/dark state rather than the OS's
          // — see `platformThemeColor()`.
          meta: themeColor
            ? [{ name: "theme-color", content: themeColor, key: "dui-theme-color" }]
            : [],
          // A TEMPLATE, not a title: pages set their own (PageTitle writes
          // document.title), and this only supplies the suffix when they do not.
          titleTemplate: name ? (title?: string) => (title ? `${title} · ${name}` : name) : undefined,
        };
      }),
    );
  },
});
