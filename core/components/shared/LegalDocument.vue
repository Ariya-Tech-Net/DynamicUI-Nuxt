<script setup lang="ts">
import { computed } from "vue";
import { useDynamicUi } from "../../context";
import { sanitizeHtml } from "../../utils/sanitizeHtml";

// A legal page — privacy policy, terms (§18.2): a title, "last updated", and the
// server's HTML through sanitizeHtml() (never a raw v-html of a payload value).
// Meant to be readable signed out: app stores require the privacy page to be.
const props = defineProps<{ title: string; html?: string | null; updatedAt?: string | null }>();
const { tr: t, formatDate } = useDynamicUi();
const safe = computed(() => sanitizeHtml(props.html ?? ""));
</script>

<template>
  <article class="mx-auto max-w-3xl px-4 py-8">
    <h1 class="text-2xl font-extrabold text-gray-900 dark:text-white">{{ title }}</h1>
    <p
      v-if="updatedAt"
      class="mt-1 text-sm text-gray-500">{{ t("ui.last_updated") }}: {{ formatDate(updatedAt) }}</p>
    <div
      v-if="safe"
      class="prose prose-sm mt-6 max-w-none dark:prose-invert"
      v-html="safe" />
    <p
      v-else
      class="mt-6 text-gray-400">—</p>
    <slot />
  </article>
</template>
