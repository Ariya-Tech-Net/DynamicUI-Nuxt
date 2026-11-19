<script setup lang="ts">
import { useDynamicUi } from "../../context";

// A section heading with an optional "view all" pill (§18.1). `to` goes through the
// host's navigate(), so core never imports NuxtLink.
withDefaults(defineProps<{ title: string; to?: string | null; linkLabel?: string | null }>(), { to: null, linkLabel: null });
const { tr: t, navigate } = useDynamicUi();
</script>

<template>
  <div class="mb-3 flex items-center justify-between gap-3">
    <h2 class="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-white">
      <slot name="icon" />
      {{ title }}
    </h2>
    <a
      v-if="to"
      :href="to"
      class="shrink-0 rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary transition hover:bg-primary/15 active:scale-95"
      @click.prevent="navigate(to)">
      {{ linkLabel ?? t("ui.view_all") }}
    </a>
  </div>
</template>
