<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useCookie, useRoute } from "#app";
import { Menu, X, ChevronsUpDown } from "lucide-vue-next";

// Collapsible-sidebar app shell: a responsive drawer on mobile, a persistent
// column on desktop that collapses to an icon rail. Drives a back-office panel and
// a customer portal from the same markup:
//   • `variant` picks the light/dark-gray panel theme or the dark-gold portal one.
//   • `nav`, `home`, `user`, `logo`, `brandName` supply the data.
//   • per-portal controls live in slots: `#footer-controls` (expanded bottom bar)
//     and `#profile-menu` (inside the profile popup, receives `{ compact }`).
// Collapse state is persisted per-portal via the `collapseCookie` prop, so an
// admin panel and a client portal in the same app remember it independently.
//
// Requires @nuxtjs/i18n in the host (nav labels are looked up as message keys).
// See app/layouts/dynamic-panel.vue for a worked example.
export interface DuiSidebarNavItem {
  to: string;
  /** i18n message key; rendered verbatim when the key doesn't exist. */
  label: string;
  /** Lucide icon component. */
  icon: any;
  /** Use exact-active matching (e.g. the "/" or "/account" overview link). */
  exact?: boolean;
  /** Optional unread badge count. */
  badge?: number;
}

const props = withDefaults(
  defineProps<{
    variant: "panel" | "account";
    nav: DuiSidebarNavItem[];
    /** Brand link target (dashboard / account home). */
    home: string;
    brandName: string;
    logo?: string;
    user: { name: string; email?: string; avatar?: string };
    /** Cookie name for the persisted desktop-collapse state. */
    collapseCookie: string;
    /** Inner width/padding classes for the main content wrapper. */
    mainClass?: string;
    /** Accessible label for the mobile menu + collapse buttons. */
    menuLabel?: string;
  }>(),
  {
    logo: "/images/logo.png",
    mainClass: "mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8",
    menuLabel: "Menu",
  },
);

const route = useRoute();

const isSidebarOpen = ref(false); // mobile drawer
const isProfileOpen = ref(false); // profile popup
// Desktop collapse (icon rail), persisted across reloads.
const sidebarCollapsed = useCookie<boolean>(props.collapseCookie, {
  default: () => false,
  sameSite: "lax",
});
const compact = computed(() => sidebarCollapsed.value && !isSidebarOpen.value);
const toggleCollapse = () => (sidebarCollapsed.value = !sidebarCollapsed.value);

watch(
  () => route.fullPath,
  () => {
    isSidebarOpen.value = false;
    isProfileOpen.value = false;
  },
);

const THEMES = {
  panel: {
    wrapper: "bg-gray-50 dark:bg-gray-950",
    mobileBar: "border-gray-200/80 bg-white/80 backdrop-blur-md dark:border-white/10 dark:bg-gray-900/80",
    mobileBtn: "text-gray-600 hover:bg-primary/10 hover:text-primary dark:text-gray-300",
    aside: "border-gray-200 bg-white dark:border-white/10 dark:bg-gray-900",
    brandBorder: "border-gray-200/80 dark:border-white/10",
    collapseBtn: "text-gray-500 hover:bg-gray-100 hover:text-primary dark:text-gray-400 dark:hover:bg-white/10",
    closeBtn: "text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10",
    brandText: "text-gray-900 dark:text-white",
    link: "text-gray-600 hover:bg-primary/10 hover:text-primary dark:text-gray-300 dark:hover:text-primary-light",
    linkActive: "!bg-primary/10 !text-primary",
    footerBorder: "border-gray-200/80 dark:border-white/10",
    popup: "border-gray-200 bg-white dark:border-white/10 dark:bg-gray-800",
    popupName: "text-gray-900 dark:text-white",
    popupEmail: "text-gray-500 dark:text-gray-400",
    triggerHover: "hover:bg-gray-100 dark:hover:bg-white/5",
    chevron: "text-gray-400",
    avatarFallback: "bg-primary/10 text-primary",
    badge: "bg-primary text-white",
  },
  account: {
    wrapper: "bg-primary-black text-white",
    mobileBar: "border-white/10 bg-primary-black/80 backdrop-blur-xl",
    mobileBtn: "text-gray-300 hover:bg-white/5 hover:text-primary-gold",
    aside: "border-white/10 bg-primary-black",
    brandBorder: "border-white/10",
    collapseBtn: "text-gray-400 hover:bg-white/10 hover:text-primary-gold",
    closeBtn: "text-gray-400 hover:bg-white/10",
    brandText: "text-white",
    link: "text-gray-300 hover:bg-white/5 hover:text-primary-gold",
    linkActive: "!bg-primary-gold/10 !text-primary-gold",
    footerBorder: "border-white/10",
    popup: "border-white/10 bg-primary-black/95 backdrop-blur-xl",
    popupName: "text-white",
    popupEmail: "text-gray-400",
    triggerHover: "hover:bg-white/5",
    chevron: "text-gray-500",
    avatarFallback: "bg-primary-gold/15 text-primary-gold",
    badge: "bg-primary-gold text-primary-black",
  },
} as const;

const t = computed(() => THEMES[props.variant]);
const linkClass = computed(
  () => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${t.value.link}`,
);
const initial = computed(() => (props.user.name || "?").charAt(0).toUpperCase());

const i18n = useI18n();
// Nav labels are either i18n keys (dashboard/projects/account.*) or plain resource
// labels ("Clients", "Roles", …). Only translate the ones that exist as keys — a
// bare $t("Clients") otherwise logs "[intlify] Not found 'Clients' key in 'en'".
const navLabel = (key: string) => (i18n.te(key) ? i18n.t(key) : key);
</script>

<template>
  <div
    class="min-h-screen"
    :class="t.wrapper">
    <!-- Mobile top bar -->
    <header
      class="sticky top-0 z-30 flex h-14 items-center justify-between border-b px-4 lg:hidden"
      :class="t.mobileBar">
      <NuxtLink
        :to="home"
        class="flex items-center gap-2 font-extrabold tracking-tight"
        :class="t.brandText">
        <img
          :src="logo"
          :alt="brandName"
          class="h-8 w-8 rounded-lg object-contain">
        {{ brandName }}
      </NuxtLink>
      <button
        class="flex h-9 w-9 items-center justify-center rounded-full transition"
        :class="t.mobileBtn"
        :aria-label="menuLabel"
        @click="isSidebarOpen = true">
        <Menu class="h-5 w-5" />
      </button>
    </header>

    <!-- Mobile overlay -->
    <div
      v-if="isSidebarOpen"
      class="fixed inset-0 z-40 bg-black/50 lg:hidden"
      @click="isSidebarOpen = false" />

    <!-- Sidebar -->
    <aside
      class="fixed inset-y-0 start-0 z-50 flex w-64 flex-col border-e transition-all duration-200 lg:!translate-x-0"
      :class="[
        t.aside,
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full',
        sidebarCollapsed ? 'lg:w-20' : 'lg:w-64',
      ]">
      <!-- Brand + collapse toggle -->
      <div
        class="flex h-16 shrink-0 items-center gap-2 border-b px-3"
        :class="[t.brandBorder, compact ? 'lg:justify-center' : '']">
        <button
          class="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg transition lg:flex"
          :class="t.collapseBtn"
          :aria-label="menuLabel"
          @click="toggleCollapse">
          <Menu class="h-5 w-5" />
        </button>
        <NuxtLink
          v-show="!compact"
          :to="home"
          class="flex items-center gap-2 text-lg font-extrabold tracking-tight"
          :class="t.brandText">
          <img
            :src="logo"
            :alt="brandName"
            class="h-9 w-9 rounded-xl object-contain">
          <span class="text-sm">{{ brandName }}</span>
        </NuxtLink>
        <button
          class="ms-auto flex h-8 w-8 items-center justify-center rounded-full lg:hidden"
          :class="t.closeBtn"
          :aria-label="menuLabel"
          @click="isSidebarOpen = false">
          <X class="h-5 w-5" />
        </button>
      </div>

      <!-- Nav -->
      <nav class="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <NuxtLink
          v-for="l in nav"
          :key="l.to"
          :to="l.to"
          :class="[linkClass, compact ? 'justify-center' : '']"
          :title="compact ? navLabel(l.label) : undefined"
          :exact-active-class="l.exact ? t.linkActive : ''"
          :active-class="l.exact ? '' : t.linkActive">
          <span class="relative flex shrink-0">
            <component
              :is="l.icon"
              class="h-5 w-5 shrink-0" />
            <span
              v-if="l.badge"
              class="absolute -end-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold"
              :class="t.badge">
              {{ l.badge > 9 ? "9+" : l.badge }}
            </span>
          </span>
          <span
            v-if="!compact"
            class="truncate">{{ navLabel(l.label) }}</span>
        </NuxtLink>
      </nav>

      <!-- Bottom: portal-specific controls (language / theme) + profile -->
      <div
        class="relative shrink-0 space-y-3 border-t p-3"
        :class="t.footerBorder">
        <!-- Optional expanded controls, only when a portal provides them (both
             portals currently keep language/theme inside the profile popup). -->
        <div v-if="!compact && $slots['footer-controls']">
          <slot name="footer-controls" />
        </div>

        <!-- Profile popup -->
        <transition
          enter-active-class="transition duration-150 ease-out"
          enter-from-class="translate-y-2 opacity-0"
          leave-active-class="transition duration-100 ease-in"
          leave-to-class="translate-y-2 opacity-0">
          <div
            v-if="isProfileOpen"
            class="absolute bottom-full start-3 z-50 mb-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border p-4 shadow-xl"
            :class="t.popup">
            <p
              class="truncate font-semibold"
              :class="t.popupName">
              {{ user.name }}
            </p>
            <p
              v-if="user.email"
              dir="ltr"
              class="mt-0.5 truncate text-start text-xs"
              :class="t.popupEmail">
              {{ user.email }}
            </p>
            <slot
              name="profile-menu"
              :compact="compact" />
          </div>
        </transition>

        <!-- Profile trigger -->
        <button
          class="flex w-full items-center gap-3 rounded-xl p-2 text-start transition"
          :class="[t.triggerHover, compact ? 'justify-center' : '']"
          :title="compact ? user.name : undefined"
          @click="isProfileOpen = !isProfileOpen">
          <img
            v-if="user.avatar"
            :src="user.avatar"
            :alt="user.name"
            class="h-10 w-10 shrink-0 rounded-full object-cover">
          <span
            v-else
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase"
            :class="t.avatarFallback">
            {{ initial }}
          </span>
          <template v-if="!compact">
            <span class="min-w-0 flex-1">
              <span
                class="block truncate text-sm font-semibold"
                :class="t.popupName">{{ user.name }}</span>
              <span
                v-if="user.email"
                class="block truncate text-xs"
                :class="t.popupEmail">{{ user.email }}</span>
            </span>
            <ChevronsUpDown
              class="h-4 w-4 shrink-0"
              :class="t.chevron" />
          </template>
        </button>
      </div>
    </aside>

    <!-- Click-catcher to close the profile popup -->
    <div
      v-if="isProfileOpen"
      class="fixed inset-0 z-40"
      @click="isProfileOpen = false" />

    <!-- Main content -->
    <div
      class="flex min-h-screen flex-col transition-all duration-200"
      :class="sidebarCollapsed ? 'lg:ms-20' : 'lg:ms-64'">
      <main
        :key="route.fullPath"
        class="flex-1 animate-fade-in">
        <div :class="mainClass">
          <slot />
        </div>
      </main>
    </div>
  </div>
</template>
