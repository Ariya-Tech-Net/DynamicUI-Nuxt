<script setup lang="ts">
import { computed } from "vue";
import { useAsyncData, useRuntimeConfig } from "#app";
import { LayoutDashboard, LogOut, Settings, Users } from "lucide-vue-next";
import { useDynamicUi } from "@ariyatech/dynamic-ui";
import type { IDynamicSessionResponse } from "@ariyatech/dynamic-ui";

// ────────────────────────────────────────────────────────────────────────────
// EXAMPLE LAYOUT — `<NuxtLayout name="dynamic-panel">`
//
// A working back-office shell wiring the layer components together:
//   <DuiSidebar>  the collapsible app shell   (auto-imported via module.ts)
//     └ #profile-menu slot → <DuiLangDropdown> + <DuiDarkModeToggle>
//
// It renders as-is with NO backend, so you can point a route at it to sanity-check
// that the layer is installed. For a real panel, copy this file into your own
// `app/layouts/` — Nuxt resolves a host layout of the same name ahead of the
// layer's, so a copy named `dynamic-panel.vue` transparently overrides this one.
//
// The pieces this layout does NOT own, because they belong to the host:
//   • the <html class="dark"> binding — see useDark()'s docblock for the one-liner
//   • authentication / the logout call
// ────────────────────────────────────────────────────────────────────────────

// Fixed, not runtime config: the session endpoint is one route on the app's OWN API,
// not a per-deploy address. A host whose profile route lives elsewhere overrides this
// layout wholesale — Nuxt resolves a host `app/layouts/dynamic-panel.vue` ahead of the
// layer's — which is the same thing it does to change anything else in here.
const SESSION_URL = "/api/profile";
const appName = (useRuntimeConfig().public.appName as string) || "Dynamic UI";

// The package's own HTTP adapter, so this request goes through whatever the HOST
// provided as `$dynamicUiHttp` — bearer token, locale header, refresh-on-401 — rather
// than a bare `$fetch` that knows none of it. Captured during setup because
// `useDynamicUi()` is an inject(); the closure is what the async handler below calls.
const { http } = useDynamicUi();

/**
 * The session request (NUXT_INTEGRATION.md §9.6).
 *
 * The nav and the signed-in user arrive from ONE call — the profile /
 * check-login-status endpoint the app already makes on boot — because the nav *is*
 * the permission set: which sections a user may reach is decided by the same check
 * that decided they are signed in at all. Fetching the sidebar separately means two
 * requests that can disagree, and the window where they do is a sidebar advertising
 * a section the API will refuse. It also costs a second waterfall before the shell
 * can paint, and leaves a path where a stale nav outlives the session.
 *
 * `useAsyncData` (not a bare await) so the payload transfers from server to client
 * and the shell is not resolved twice per navigation.
 */
const { data: session } = await useAsyncData<IDynamicSessionResponse | null>(
	"dui-session",
	() => http<IDynamicSessionResponse>(SESSION_URL),
	// A failed request does NOT throw here — `useAsyncData` surfaces it on `error` and
	// leaves `data` null, which is what the fallbacks below are for. That is deliberate:
	// a missing or unreachable session endpoint should degrade the shell's chrome, not
	// blank the whole app. A 401 is the host's auth middleware to act on, not this
	// layout's — it owns the redirect to /login.
	{ default: () => null },
);

// ── Fallback nav ─────────────────────────────────────────────────────────────
// Used ONLY when the session request returned nothing, so this file still renders
// standalone as the installation sanity-check it is meant to be. A real panel gets
// its nav from the server and should never reach this array.
//
// `label` is looked up as an i18n key and falls back to the literal string, so
// "Members" renders as-is until you add a translation for it.
const FALLBACK_NAV = [
	{ to: "/", label: "navigation.dashboard", icon: LayoutDashboard, exact: true },
	{ to: "/members", label: "Members", icon: Users },
	{ to: "/settings", label: "Settings", icon: Settings },
];

const sidebar = computed(() => session.value?.sidebar ?? null);

/**
 * The platform brand (§11), already fetched by `plugins/dynamic-platform.ts` —
 * `usePlatform()` READS that state and never re-requests it.
 *
 * PRECEDENCE: the sidebar wins where it speaks. One app can serve an admin panel and a
 * customer portal that legitimately carry different names and logos, and that is a
 * per-portal decision the sidebar payload owns; the platform values are the tenant-wide
 * default beneath it. Neither is required — below both sits the host's own `appName`.
 *
 * Since 1.10.0 the MIDDLE link is inside `<DuiSidebar>`: passing an empty brand name
 * or logo makes it read the platform itself, so this layout only has to supply the
 * sidebar's value and the host's floor. `usePlatform()` is there for a host that
 * needs the same brand somewhere the sidebar is not — a splash, a print header.
 */

// The tenant-wide brand, for the one slot the sidebar cannot fill on its own: the
// name still needs the host's `appName` underneath it.
const { name: platformName } = usePlatform();

// Icon strings from the server are resolved to Lucide components by <DuiSidebar>
// itself, so the two sources can be mixed without the layout knowing which it has.
const nav = computed(() => sidebar.value?.nav ?? FALLBACK_NAV);

const user = computed(() => {
	const account = session.value?.user;
	return {
		name: account?.name ?? "Signed-in user",
		email: account?.email ?? "",
		avatar: account?.avatar || undefined,
	};
});

function logout() {
	// Replace with your auth store's logout, then navigateTo("/login").
}
</script>

<template>
  <DuiSidebar
    :variant="sidebar?.variant ?? 'panel'"
    :nav="nav"
    :home="sidebar?.home ?? '/'"
    :brand-name="sidebar?.brandName || platformName || appName"
    :logo="sidebar?.logo || undefined"
    :user="user"
    collapse-cookie="dui_panel_sidebar_collapsed">
    <!-- Language + theme controls live inside the profile popup, so the sidebar
         footer stays clean in both the expanded and the collapsed (icon rail)
         states. The slot also exposes `compact` if you need to adapt to it. -->
    <template #profile-menu>
      <div class="mt-3 flex items-center gap-2 border-t border-gray-100 pt-3 dark:border-white/10">
        <DuiLangDropdown class="flex-1" />
        <DuiDarkModeToggle />
      </div>
      <button
        class="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-500/10"
        @click="logout">
        <LogOut class="h-5 w-5 shrink-0" />
        Log out
      </button>
    </template>

    <slot />
  </DuiSidebar>
</template>
