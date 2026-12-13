<script setup lang="ts">
import { ref, computed, nextTick } from "vue";
import { useI18n } from "vue-i18n";
import { useCookie } from "#app";
import { Globe, Check, ChevronDown } from "lucide-vue-next";

// Dropdown language selector for the panel + client sidebars. Lists every locale
// the host configured in `i18n.locales`; clicking one switches immediately and
// persists to the `i18n_locale` cookie, which the layer's i18n-init plugin reads
// back on the next boot (before hydration, so there's no post-hydration swap).
// Opens UPWARD — it sits at the bottom of a sidebar — so the menu is never
// clipped. `tone` themes it for the light/dark panel ("panel") or a dark-gold
// portal ("gold").
//
// Requires @nuxtjs/i18n in the host. `label` is a plain string rather than an
// i18n key so the component carries no assumption about the host's message tree.
//
// `cookie`: the name the host keeps the language under, when it is not the layer's
// `i18n_locale` — a host whose API client and own boot plugin already read another
// cookie (pay4me's `locale`). Writing only `i18n_locale` there switched nothing: the
// host's plugin runs after the layer's and put the old language straight back.
const props = withDefaults(
  defineProps<{ tone?: "panel" | "gold"; label?: string; cookie?: string }>(),
  { tone: "panel", label: "Language", cookie: "i18n_locale" },
);

const { locale, locales } = useI18n();
const localeCookie = useCookie<string>(props.cookie, {
  maxAge: 60 * 60 * 24 * 365,
  path: "/",
  sameSite: "lax",
});
const open = ref(false);

const available = computed(() =>
  (locales.value as any[]).map((l) =>
    typeof l === "string" ? { code: l, name: l } : l,
  ),
);
const current = computed(() =>
  available.value.find((l) => l.code === locale.value),
);

async function select(code: string) {
  open.value = false;
  if (code === locale.value) return;

  // Swapping the vue-i18n locale in place only retranslates strings the FRONTEND
  // owns. Every schema on screen — form labels, table headers, show fields — was
  // translated by the API for the previous locale and would stay stale until the
  // next fetch. So persist the choice and hard-reload: the layer's i18n-init
  // plugin restores the cookie's locale before hydration, and every request goes
  // back out with the new language.
  localeCookie.value = code;
  // useCookie's ref writes through to document.cookie in a watcher, so let it
  // flush before we tear the page down — otherwise the reload can race it and
  // come back in the OLD language.
  await nextTick();
  if (typeof window === "undefined") return;
  // A `?lang=` in the address would pin the OLD language on reload (hosts let the
  // URL win over the cookie, so each language has its own crawlable address), so
  // rewrite it to the new one rather than reloading as-is.
  const url = new URL(window.location.href);
  if (url.searchParams.has("lang")) {
    url.searchParams.set("lang", code);
    window.location.replace(url.toString());
    return;
  }
  window.location.reload();
}

const cls = computed(() =>
  props.tone === "gold"
    ? {
        trigger:
          "border-white/10 bg-white/5 text-gray-200 hover:border-primary-gold/40 hover:text-primary-gold",
        menu: "border-white/10 bg-primary-black/95 backdrop-blur-xl",
        item: "text-gray-200 hover:bg-white/5",
        active: "bg-primary-gold/10 text-primary-gold",
      }
    : {
        trigger:
          "border-gray-200 bg-white text-gray-600 hover:border-primary/40 hover:text-primary dark:border-white/10 dark:bg-white/5 dark:text-gray-300 dark:hover:text-primary-light",
        menu: "border-gray-200 bg-white dark:border-white/10 dark:bg-gray-800",
        item: "text-gray-600 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/5",
        active: "bg-primary/10 text-primary dark:text-primary-light",
      },
);
</script>

<template>
  <div class="relative">
    <button
      type="button"
      class="inline-flex w-full items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition"
      :class="cls.trigger"
      :aria-label="label"
      @click="open = !open">
      <Globe class="h-4 w-4 shrink-0" />
      <span class="flex-1 truncate text-start">{{ current?.name ?? current?.code }}</span>
      <ChevronDown
        class="h-3.5 w-3.5 shrink-0 transition-transform"
        :class="open ? 'rotate-180' : ''" />
    </button>

    <!-- click-catcher -->
    <div
      v-if="open"
      class="fixed inset-0 z-40"
      @click="open = false" />

    <transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="translate-y-1 opacity-0"
      leave-active-class="transition duration-100 ease-in"
      leave-to-class="translate-y-1 opacity-0">
      <div
        v-if="open"
        class="absolute bottom-full z-50 mb-2 w-full min-w-[10rem] overflow-hidden rounded-xl border p-1 shadow-xl"
        :class="cls.menu">
        <button
          v-for="l in available"
          :key="l.code"
          type="button"
          class="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition"
          :class="l.code === locale ? cls.active : cls.item"
          @click="select(l.code)">
          <span class="truncate">{{ l.name ?? l.code }}</span>
          <Check
            v-if="l.code === locale"
            class="h-4 w-4 shrink-0" />
        </button>
      </div>
    </transition>
  </div>
</template>
