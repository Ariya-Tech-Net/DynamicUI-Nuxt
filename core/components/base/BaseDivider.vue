<script setup lang="ts">
// A horizontal rule with an optional centered label (e.g. an "or" separator
// between a form and a social-login button). Pass text via `label` or the
// default slot; with neither it renders a plain rule.
defineProps<{ label?: string }>();
</script>

<template>
  <div class="flex items-center gap-3">
    <span class="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
    <span
      v-if="label || $slots.default"
      class="text-xs uppercase tracking-wide text-gray-400">
      <slot>{{ label }}</slot>
    </span>
    <span class="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
  </div>
</template>
