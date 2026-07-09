<script setup lang="ts">
import { computed } from "vue";
import { SunIcon, MoonIcon } from "lucide-vue-next";
import { useDark } from "../composables/useDark";

// Icon button that flips the shared dark-mode state (theme cookie + useState), so
// the preference is consistent app-wide and already correct during SSR — provided
// the host mirrors `isDark` onto the <html> class. See useDark().
//
// Labels are props, not i18n keys, so the component works in a host without
// @nuxtjs/i18n. Bind translated strings to `light-label` / `dark-label` when the
// host does have translations for them.
const props = withDefaults(
  defineProps<{ lightLabel?: string; darkLabel?: string }>(),
  { lightLabel: "Light mode", darkLabel: "Dark mode" },
);

const { isDark, toggle } = useDark();
// Describes what the button will DO, not the state it is in.
const label = computed(() => (isDark.value ? props.lightLabel : props.darkLabel));
</script>

<template>
  <button
    type="button"
    class="flex h-9 w-9 items-center justify-center rounded-full text-gray-600 transition hover:bg-primary/10 hover:text-primary dark:text-gray-300 dark:hover:text-primary-light"
    :aria-label="label"
    :title="label"
    @click="toggle">
    <SunIcon
      v-if="isDark"
      class="h-4 w-4" />
    <MoonIcon
      v-else
      class="h-4 w-4" />
  </button>
</template>
