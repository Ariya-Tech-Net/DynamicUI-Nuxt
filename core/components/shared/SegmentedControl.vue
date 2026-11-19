<script setup lang="ts">
// A row of mutually exclusive options (Flutter `Segmented`, §18.1).
export interface SegmentOption { value: string | number; label: string }
defineProps<{ options: SegmentOption[] }>();
const model = defineModel<string | number | null>({ default: null });
</script>

<template>
  <div
    class="inline-flex rounded-xl bg-gray-100 p-1 dark:bg-white/5"
    role="tablist">
    <button
      v-for="o in options"
      :key="String(o.value)"
      type="button"
      role="tab"
      :aria-selected="model === o.value"
      class="rounded-lg px-3.5 py-1.5 text-sm font-semibold transition"
      :class="model === o.value ? 'bg-white text-primary shadow-sm dark:bg-gray-800' : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white'"
      @click="model = o.value">
      {{ o.label }}
    </button>
  </div>
</template>
