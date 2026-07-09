<script setup lang="ts">
import { LoaderCircle } from "lucide-vue-next";

// Presentational "Continue with Google" button — logic-free: the host wires the
// OAuth redirect/callback and listens to @click. Google's brand mark has no
// Lucide glyph, so it stays as the official multicolour SVG; the loading state
// uses Lucide's spinner (LoaderCircle), consistent with BaseButton.
withDefaults(
  defineProps<{
    label?: string;
    loading?: boolean;
    disabled?: boolean;
  }>(),
  { label: "Continue with Google", loading: false, disabled: false },
);

defineEmits<{ click: [event: MouseEvent] }>();
</script>

<template>
  <button
    type="button"
    :disabled="disabled || loading"
    class="flex w-full items-center justify-center gap-3 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-60 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
    @click="$emit('click', $event)">
    <LoaderCircle
      v-if="loading"
      class="h-5 w-5 animate-spin text-gray-400" />
    <svg
      v-else
      class="h-5 w-5"
      viewBox="0 0 24 24"
      aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38Z" />
    </svg>
    <span>{{ label }}</span>
  </button>
</template>
