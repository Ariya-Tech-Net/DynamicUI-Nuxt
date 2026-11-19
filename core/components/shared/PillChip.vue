<script setup lang="ts">
// A selectable rounded chip, for filters and categories (§18.1).
withDefaults(defineProps<{ label: string; selected?: boolean; count?: number | null }>(), { selected: false, count: null });
defineEmits<{ click: [] }>();
</script>

<template>
  <button
    type="button"
    class="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition active:scale-95"
    :class="selected ? 'border-primary bg-primary text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-primary/40 dark:border-white/10 dark:bg-gray-900 dark:text-gray-200'"
    :aria-pressed="selected"
    @click="$emit('click')">
    <slot name="icon" />
    {{ label }}
    <span
      v-if="count != null"
      class="rounded-full px-1.5 text-xs"
      :class="selected ? 'bg-white/25' : 'bg-gray-100 dark:bg-white/10'">{{ count }}</span>
  </button>
</template>
