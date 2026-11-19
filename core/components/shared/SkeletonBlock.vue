<script setup lang="ts">
// A grey placeholder block while content loads (Flutter `Skeleton`, §18.1). Size it
// with classes; `lines` draws a paragraph of bars instead.
withDefaults(defineProps<{ lines?: number }>(), { lines: 0 });
</script>

<template>
  <div
    v-if="lines > 0"
    class="space-y-2">
    <div
      v-for="i in lines"
      :key="i"
      class="h-3 animate-pulse rounded bg-gray-200 dark:bg-gray-800"
      :class="i === lines ? 'w-2/3' : 'w-full'" />
  </div>
  <div
    v-else
    class="animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800" />
</template>
