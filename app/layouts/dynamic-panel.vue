<script setup lang="ts">
import { computed } from "vue";
import { useRuntimeConfig, useState } from "#app";
import { LayoutDashboard, LogOut, Settings, Users } from "lucide-vue-next";

// ────────────────────────────────────────────────────────────────────────────
// EXAMPLE LAYOUT — `<NuxtLayout name="dynamic-panel">`
//
// A working back-office shell wiring the three layer components together:
//   <DuiSidebar>  the collapsible app shell   (auto-imported via module.ts)
//     └ #profile-menu slot → <DuiLangDropdown> + <DuiDarkModeToggle>
//
// It renders as-is, so you can point a route at it to sanity-check that the layer
// is installed. For a real panel, copy this file into your own `app/layouts/`
// and replace the two marked blocks — the nav array and the signed-in user. Nuxt
// resolves a host layout of the same name ahead of the layer's, so a copy named
// `dynamic-panel.vue` transparently overrides this one.
//
// The pieces this layout does NOT own, because they belong to the host:
//   • the <html class="dark"> binding — see useDark()'s docblock for the one-liner
//   • authentication / the logout call
// ────────────────────────────────────────────────────────────────────────────

const appName = (useRuntimeConfig().public.appName as string) || "Dynamic UI";

// ── Replace me: your routes ──────────────────────────────────────────────────
// `label` is looked up as an i18n key and falls back to the literal string, so
// "Members" renders as-is until you add a translation for it.
const nav = [
  { to: "/", label: "navigation.dashboard", icon: LayoutDashboard, exact: true },
  { to: "/members", label: "Members", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
];

// ── Replace me: your authenticated user ──────────────────────────────────────
// Swap this useState placeholder for your auth store, e.g. `const auth = useAuthStore()`.
const account = useState("dui-example-user", () => ({
  name: "Signed-in user",
  email: "",
  avatar: "",
}));

const user = computed(() => ({
  name: account.value.name,
  email: account.value.email,
  avatar: account.value.avatar || undefined,
}));

function logout() {
  // Replace with your auth store's logout, then navigateTo("/login").
}
</script>

<template>
  <DuiSidebar
    variant="panel"
    :nav="nav"
    home="/"
    :brand-name="appName"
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
