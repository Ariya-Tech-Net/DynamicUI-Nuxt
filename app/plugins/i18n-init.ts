import { defineNuxtPlugin, useCookie } from "#app";

// Restore the user's persisted UI language from the `i18n_locale` cookie during
// SSR AND on the client BEFORE hydration, so the very first painted HTML — on the
// server and the client's first render — is already in the chosen locale. This is
// the cookie DuiLangDropdown writes.
//
// This MUST be universal (no `.client` suffix) and it MUST `await` setLocale. That
// combination is the whole point:
//   - Universal → the server renders in the saved locale, so the SSR HTML is right.
//   - Awaited on the client → Nuxt blocks hydration until the locale's (lazily
//     loaded) message files are in memory, so the client's FIRST render is also the
//     saved locale. Server and client therefore agree → no hydration mismatch.
//
// An earlier version was `i18n-init.client.ts` and fired setLocale WITHOUT await,
// which switched the language *after* hydration. That post-hydration swap tore the
// DOM (mangled `/account/*` UI) and, because it broke the layouts' onMounted, left
// the boot splash stuck forever. Restoring the locale up-front removes the swap
// entirely — mirroring Otlub, whose i18n-init works exactly this way.
//
// No-ops when the host has no i18n installed (@nuxtjs/i18n is an optional peer),
// and when a visitor has no cookie — they keep the host's configured
// `defaultLocale`. Hosts should leave `i18n.detectBrowserLanguage` off so this
// cookie stays the single source of a non-default locale.
export default defineNuxtPlugin(async (nuxtApp) => {
  const i18n: any = nuxtApp.$i18n;
  if (!i18n?.setLocale) return;

  const saved = useCookie<string | null>("i18n_locale").value;
  if (!saved || saved === i18n.locale.value) return;

  // Guard against a tampered/stale cookie holding a locale the host doesn't ship.
  const available = (i18n.locales?.value ?? i18n.locales ?? []).map((l: any) =>
    typeof l === "string" ? l : l.code,
  );
  if (available.includes(saved)) {
    await i18n.setLocale(saved);
  }
});
