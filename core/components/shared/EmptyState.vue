<script setup lang="ts">
import { Inbox } from "lucide-vue-next";

// Nothing to show: an icon, a title, a hint and an optional action (§18.1).
// Pass a lucide component as `icon`, or use the #icon slot.
defineProps<{ title: string; hint?: string | null; icon?: unknown }>();
</script>

<template>
  <div class="flex flex-col items-center justify-center px-6 py-12 text-center">
    <div class="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
      <slot name="icon">
        <component
          :is="icon ?? Inbox"
          class="h-8 w-8" />
      </slot>
    </div>
    <p class="text-base font-bold text-gray-900 dark:text-white">{{ title }}</p>
    <p
      v-if="hint"
      class="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">{{ hint }}</p>
    <div
      v-if="$slots.default"
      class="mt-5">
      <slot />
    </div>
  </div>
</template>
