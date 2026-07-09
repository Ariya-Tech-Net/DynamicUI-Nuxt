<script setup lang="ts">
import { computed } from "vue";

// App-start splash (mirrors Otlub's ExternelLoader): the brand mark with a gentle
// "breathing" tile and an indeterminate bar. Rendered ONCE at the root (app.vue)
// while the app hydrates, then removed. Because the saved language is restored
// before first paint (see the universal i18n-init plugin), this is purely a boot
// screen — there's no locale swap left to hide.
//   tone="gold"  → dark marketing site + client portal (gold accents)
//   tone="panel" → light/dark admin panel (primary accents)
//
// Branding arrives as props, not a runtime-config read, so this component stays
// in the framework-agnostic core.
const props = withDefaults(
  defineProps<{
    tone?: "gold" | "panel";
    appName?: string;
    logo?: string;
  }>(),
  { tone: "gold", appName: "", logo: "/images/logo.png" },
);
const gold = computed(() => props.tone === "gold");
</script>

<template>
  <div
    class="at-splash fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 overflow-hidden"
    :class="gold ? 'bg-primary-black' : 'bg-white dark:bg-gray-950'">
    <!-- Soft brand glow -->
    <div
      class="pointer-events-none absolute h-80 w-80 rounded-full blur-3xl"
      :class="gold ? 'bg-primary-gold/15' : 'bg-primary/15'" />

    <!-- Logo tile (app-icon feel) -->
    <div
      class="at-logo relative rounded-[28px] p-2.5 shadow-xl ring-1"
      :class="gold
        ? 'bg-white/5 shadow-primary-gold/25 ring-white/10'
        : 'bg-white shadow-primary/25 ring-black/5'">
      <img
        :src="logo"
        alt=""
        class="h-24 w-24 rounded-2xl object-contain">
    </div>

    <p
      v-if="appName"
      class="relative text-2xl font-extrabold tracking-tight"
      :class="gold ? 'text-white' : 'text-gray-900 dark:text-white'">
      {{ appName }}
    </p>

    <!-- Modern indeterminate bar -->
    <div
      class="relative h-1.5 w-40 overflow-hidden rounded-full"
      :class="gold ? 'bg-white/10' : 'bg-primary/10 dark:bg-white/10'">
      <span
        class="at-bar block h-full w-2/5 rounded-full"
        :class="gold
          ? 'bg-gradient-to-r from-primary-gold to-yellow-200'
          : 'bg-gradient-to-r from-primary to-primary-light'" />
    </div>
  </div>
</template>

<style scoped>
/* No-JS last resort. The splash is SSR-painted and normally removed by client JS
   (app.vue clears the flag on mount). If the client bundle ever fails to run — a
   hydration crash, a failed chunk — that JS never fires and the overlay would
   stick forever. This pure-CSS timeline runs without any JavaScript: after 7s it
   fades the overlay out and makes it click-through, so the server-rendered page
   underneath stays reachable. Healthy loads clear the splash in well under 7s, so
   this only ever fires when JS is truly dead. */
.at-splash {
  animation: at-autohide 600ms ease-out 7s forwards;
}
@keyframes at-autohide {
  to {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
}
.at-logo {
  animation: at-breathe 1.9s ease-in-out infinite;
}
@keyframes at-breathe {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.05);
  }
}
.at-bar {
  animation: at-slide 1.15s ease-in-out infinite;
}
@keyframes at-slide {
  0% {
    transform: translateX(-140%);
  }
  100% {
    transform: translateX(320%);
  }
}
</style>
