<script setup lang="ts">
import { computed, defineComponent, h, ref, watch, type Component } from "vue";
import { useI18n } from "vue-i18n";
import { useCookie, useNuxtApp, useRoute } from "#app";
import { usePreloadedPages } from "../composables/usePreloadedPages";
import { usePlatform } from "../composables/usePlatform";
import { Menu, X, ChevronsUpDown, ChevronDown } from "lucide-vue-next";
import { LucideIcon } from "@ariyatech/dynamic-ui";

// Collapsible-sidebar app shell: a responsive drawer on mobile, a persistent
// column on desktop that collapses to an icon rail. Drives a back-office panel and
// a customer portal from the same markup:
//   • `variant` picks the light/dark-gray panel theme or the dark-gold portal one.
//   • `nav`, `home`, `user`, `logo`, `brandName` supply the data. The last two
//     fall back to the PLATFORM brand (NUXT_INTEGRATION.md §11) when omitted, so
//     a tenant's name and logo reach the shell without the host wiring them.
//   • per-portal chrome lives in slots:
//       #header-actions  — top of the shell; rendered BOTH in the mobile top bar
//                          and in the desktop brand row, and receives
//                          `{ context: "mobile" | "desktop" }` so a host can render
//                          a compact variant on mobile, or skip one entirely. This
//                          is where always-visible controls belong (a shift toggle,
//                          a notifications bell) — the footer is behind the drawer
//                          on mobile.
//       #footer-controls — bottom bar, above the profile trigger; receives
//                          `{ compact }`. Stays rendered in the collapsed icon rail
//                          (centred), so controls put here aren't stranded.
//       #profile-menu    — inside the profile popup; receives `{ compact }`.
// A control anchored in the footer opens UPWARD — pass `side="top"` to any popover
// you put there (e.g. <NotificationsBell side="top" align="start" />), or its panel
// drops off the bottom of the viewport.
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
  /**
   * Optional count badge (unread notifications, pending orders, …).
   * A PARENT with children and no badge of its own shows the SUM of its children's —
   * otherwise a collapsed group hides the very count it exists to surface.
   */
  badge?: number;
  /**
   * Sub-items. A parent with children is a collapsible group: it is not itself a
   * link, so `to` is ignored (pass "" or the first child's path — it is never
   * navigated to).
   */
  children?: DuiSidebarNavItem[];
  /** This link's page descriptor, when the backend preloaded it (§9.6). */
  page?: unknown;
}

const props = withDefaults(
  defineProps<{
    variant: "panel" | "account";
    nav: DuiSidebarNavItem[];
    /** Brand link target (dashboard / account home). */
    home: string;
    /**
     * Overrides the platform brand name (§11.5). Send `sidebar.brandName` here
     * when the session payload carries one — it is authoritative, because one app
     * can serve an admin panel and a customer portal under different names.
     */
    brandName?: string;
    /** Same precedence as `brandName`: sidebar → platform → the default below. */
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
    brandName: "",
    logo: "",
    mainClass: "mx-auto w-full max-w-9xl px-4 py-6 sm:px-6 lg:px-8",
    menuLabel: "Menu",
  },
);

const route = useRoute();

// §9.6: links that carry their page descriptor need no `dynamic-page` request. Done in
// setup as well as on change, so a first click finds them. The locale is read when the
// nav arrives, because that is the language its titles were translated into.
const nuxtApp = useNuxtApp();
const preloadedPages = usePreloadedPages();
const registerPreloads = () =>
  preloadedPages.register(props.nav, ((nuxtApp.$i18n as any)?.locale?.value as string) ?? "");
registerPreloads();
watch(() => props.nav, registerPreloads);

// §11.5: sidebar → platform → the built-in default. The props win when they
// carry anything, because a per-portal name/logo on the session payload is a
// decision this component has no way to second-guess.
const { name: platformName, icon: platformIcon } = usePlatform();
const brand = computed(() => props.brandName || platformName.value || "");
const brandLogo = computed(() => props.logo || platformIcon.value || "/images/logo.png");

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

// The panel's DARK surfaces read `--dui-page-dark` / `--dui-panel-dark` (RGB
// channels), which each UI theme sets (themes/_theme-*.css): the navy grays below are
// only the fallback. Hard-coded, a neutral theme (fluent, shadcn) put a navy sidebar
// beside its gray cards and the panel never followed the theme switch.
const THEMES = {
  panel: {
    wrapper: "bg-gray-50 dark:bg-[rgb(var(--dui-page-dark,3_7_18))]",
    mobileBar: "border-gray-200/80 bg-white/80 backdrop-blur-md dark:border-white/10 dark:bg-[rgb(var(--dui-panel-dark,17_24_39)/0.8)]",
    mobileBtn: "text-gray-600 hover:bg-primary/10 hover:text-primary dark:text-gray-300",
    aside: "border-gray-200 bg-white dark:border-white/10 dark:bg-[rgb(var(--dui-panel-dark,17_24_39))]",
    brandBorder: "border-gray-200/80 dark:border-white/10",
    collapseBtn: "text-gray-500 hover:bg-gray-100 hover:text-primary dark:text-gray-400 dark:hover:bg-white/10",
    closeBtn: "text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10",
    brandText: "text-gray-900 dark:text-white",
    link: "text-gray-600 hover:bg-primary/10 hover:text-primary dark:text-gray-300 dark:hover:text-primary-light",
    linkActive: "!bg-primary/10 !text-primary",
    footerBorder: "border-gray-200/80 dark:border-white/10",
    popup: "border-gray-200 bg-white dark:border-white/10 dark:bg-[rgb(var(--dui-popup-dark,31_41_55))]",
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

// --- Nav groups (items with `children`) --------------------------------------

const openGroups = ref<Set<string>>(new Set());

const groupKey = (item: DuiSidebarNavItem) => item.label || item.to;

/** Does this group contain the current route? */
const hasActiveChild = (item: DuiSidebarNavItem) =>
  (item.children ?? []).some((c) => c.to && route.path.startsWith(c.to));

/**
 * A group's count. Its own badge wins; otherwise the children's are SUMMED.
 *
 * Without the rollup a collapsed group hides exactly the number it exists to show:
 * "Orders (12)" collapses to "Orders", and the 12 pending orders become invisible
 * until the user happens to expand it.
 */
const groupBadge = (item: DuiSidebarNavItem): number =>
  item.badge ?? (item.children ?? []).reduce((sum, c) => sum + (c.badge ?? 0), 0);

const isGroupOpen = (item: DuiSidebarNavItem) =>
  openGroups.value.has(groupKey(item)) || hasActiveChild(item);

const toggleGroup = (item: DuiSidebarNavItem) => {
  // Collapsed rail: there is no room for a submenu, and a flyout would be a second
  // popup layer to manage. Expand the rail and open the group in one click instead.
  if (compact.value) {
    sidebarCollapsed.value = false;
  }
  const key = groupKey(item);
  const next = new Set(openGroups.value);
  next.has(key) ? next.delete(key) : next.add(key);
  openGroups.value = next;
};

// Open whichever group owns the current route, on load and on every navigation —
// otherwise a deep link lands the user on a page whose nav entry is hidden inside a
// shut group, and the sidebar looks like it has nothing selected.
watch(
  () => route.path,
  () => {
    const next = new Set(openGroups.value);
    for (const item of props.nav) {
      if (item.children?.length && hasActiveChild(item)) {
        next.add(groupKey(item));
      }
    }
    openGroups.value = next;
  },
  { immediate: true },
);

const i18n = useI18n();
// Nav labels are either i18n keys (dashboard/projects/account.*) or plain resource
// labels ("Clients", "Roles", …). Only translate the ones that exist as keys — a
// bare $t("Clients") otherwise logs "[intlify] Not found 'Clients' key in 'en'".
const navLabel = (key: string) => (i18n.te(key) ? i18n.t(key) : key);

// Resolve an icon that may be a Lucide name string (from PHP/JSON) or a Vue
// component reference (from a host layout), so <component :is> works uniformly.
//
// A NAME goes through <LucideIcon>, which bundles 50 common icons and lazy-loads the
// rest (core/utils/eagerIcons). This file used to `import * as lucideIcons`, which put
// all ~3,400 icons in every host's main bundle just to look a name up. `iconClasses: ""`
// so the icon takes the link's colour, not LucideIcon's default `text-primary`; the
// caller's `h-5 w-5` falls through to the svg. One wrapper per name, memoised, so a
// re-render hands <component :is> the same component instead of remounting it.
const namedIcons = new Map<string, Component>();
const resolveIcon = (icon: any): Component | null => {
  if (typeof icon !== "string") return icon ?? null;
  let component = namedIcons.get(icon);
  if (!component) {
    component = defineComponent({
      name: "DuiNavIcon",
      inheritAttrs: false, // passed on explicitly below
      setup: (_, { attrs }) => () => h(LucideIcon as Component, { ...attrs, name: icon, iconClasses: "" }),
    });
    namedIcons.set(icon, component);
  }
  return component;
};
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
          :src="brandLogo"
          :alt="brand"
          class="h-8 w-8 rounded-lg object-contain">
        {{ brand }}
      </NuxtLink>
      <div class="ms-auto flex items-center gap-1">
        <slot
          name="header-actions"
          context="mobile" />
        <button
          class="flex h-9 w-9 items-center justify-center rounded-full transition"
          :class="t.mobileBtn"
          :aria-label="menuLabel"
          @click="isSidebarOpen = true">
          <Menu class="h-5 w-5" />
        </button>
      </div>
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
            :src="brandLogo"
            :alt="brand"
            class="h-9 w-9 rounded-xl object-contain">
          <span class="text-sm">{{ brand }}</span>
        </NuxtLink>
        <!-- Desktop counterpart of the mobile-bar actions. Both this and the close
             button below claim `ms-auto`, which is safe: they are `lg:`-exclusive,
             so only one is ever displayed. -->
        <div
          v-if="!compact"
          class="ms-auto hidden items-center gap-1 lg:flex">
          <slot
            name="header-actions"
            context="desktop" />
        </div>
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
        <template
          v-for="l in nav"
          :key="l.label || l.to">
          <!-- A GROUP: an item with children. Not a link itself — clicking it opens the
               group. In the collapsed rail it expands the rail first, because there is
               no room for a submenu there and a flyout would be a second popup layer. -->
          <div v-if="l.children?.length">
            <button
              type="button"
              :class="[linkClass, compact ? 'justify-center' : '', 'w-full']"
              :title="compact ? navLabel(l.label) : undefined"
              :aria-expanded="isGroupOpen(l)"
              @click="toggleGroup(l)">
              <span class="relative flex shrink-0">
                <component
                  :is="resolveIcon(l.icon)"
                  class="h-5 w-5 shrink-0" />
                <!-- The group's own badge, else the SUM of its children's — a shut
                     group must not swallow the count it exists to surface. -->
                <span
                  v-if="groupBadge(l)"
                  class="absolute -end-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold"
                  :class="t.badge">
                  {{ groupBadge(l) > 9 ? "9+" : groupBadge(l) }}
                </span>
              </span>
              <template v-if="!compact">
                <span class="flex-1 truncate text-start">{{ navLabel(l.label) }}</span>
                <ChevronDown
                  class="h-4 w-4 shrink-0 transition-transform"
                  :class="isGroupOpen(l) ? 'rotate-180' : ''" />
              </template>
            </button>

            <div
              v-if="isGroupOpen(l) && !compact"
              class="mt-1 space-y-1 border-s ps-3"
              :class="t.footerBorder">
              <NuxtLink
                v-for="c in l.children"
                :key="c.to"
                :to="c.to"
                :class="[linkClass, 'py-2 text-[13px]']"
                :exact-active-class="c.exact ? t.linkActive : ''"
                :active-class="c.exact ? '' : t.linkActive">
                <span class="relative flex shrink-0">
                  <component
                    :is="resolveIcon(c.icon)"
                    v-if="c.icon"
                    class="h-4 w-4 shrink-0" />
                </span>
                <span class="flex-1 truncate">{{ navLabel(c.label) }}</span>
                <span
                  v-if="c.badge"
                  class="flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold"
                  :class="t.badge">
                  {{ c.badge > 9 ? "9+" : c.badge }}
                </span>
              </NuxtLink>
            </div>
          </div>

          <!-- A plain link. -->
          <NuxtLink
            v-else
            :to="l.to"
            :class="[linkClass, compact ? 'justify-center' : '']"
            :title="compact ? navLabel(l.label) : undefined"
            :exact-active-class="l.exact ? t.linkActive : ''"
            :active-class="l.exact ? '' : t.linkActive">
            <span class="relative flex shrink-0">
              <!-- resolveIcon, not `l.icon`: a server-driven sidebar sends `icon` as a
                   Lucide NAME (§9.3), and a bare string here resolves to an unknown
                   element that renders nothing — so a top-level link lost its icon
                   entirely, and its badge, which is positioned against this span,
                   was left floating alone in the icon column. The group and child
                   branches always resolved it; this one was the odd one out. -->
              <component
                :is="resolveIcon(l.icon)"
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
        </template>
      </nav>

      <!-- Bottom: portal-specific controls (language / theme) + profile -->
      <div
        class="relative shrink-0 space-y-3 border-t p-3"
        :class="t.footerBorder">
        <!-- Portal controls, aligned to the profile trigger's avatar column below
             (the trigger's own p-2 is what the px-2 here matches). Kept mounted in
             the collapsed rail — hiding it there would strand whatever the host put
             in it, which for most portals is the only notifications entry point.
             In the rail they STACK: the column is 80px wide, so a row of two or more
             controls overflows it and the extras get pushed out of sight.
             NOTE: on MOBILE this whole footer lives inside the drawer, so anything in
             here is one tap away from invisible. Always-visible chrome belongs in
             #header-actions, which renders in the mobile top bar too. -->
        <div
          v-if="$slots['footer-controls']"
          class="flex gap-1"
          :class="compact ? 'flex-col items-center' : 'items-center px-2'">
          <slot
            name="footer-controls"
            :compact="compact" />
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
