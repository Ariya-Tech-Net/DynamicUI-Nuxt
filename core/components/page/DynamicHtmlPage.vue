<script setup lang="ts">
/**
 * The `type: "html"` dynamic page (NUXT_INTEGRATION.md §10) — a server-authored
 * block of markup: a terms page, a printable notice, a dashboard the backend
 * composes itself.
 *
 * The markup is SANITIZED before it reaches `v-html`. That is not optional and not
 * a host setting: the descriptor arrives as JSON over the same channel every other
 * payload does, so the same rule applies to it as to a `background` or an `icon` —
 * validate, never interpolate. See utils/sanitizeHtml for what survives.
 */
import { computed } from "vue";
import { sanitizeHtml } from "../../utils/sanitizeHtml";
import { iconImageSrc, iconLucideName } from "../../utils/iconSource";
import LucideIcon from "../base/LucideIcon.vue";

const props = defineProps<{
	html?: string | null;
	title?: string | null;
	description?: string | null;
	icon?: string | null;
}>();

const safeHtml = computed(() => sanitizeHtml(props.html));

// Same two-branch icon resolution the show header uses (§6.0): an image URL fills
// the slot, a Lucide name gets the tinted box behind it.
const headerImage = computed(() => iconImageSrc(props.icon));
const headerIcon = computed(() => iconLucideName(props.icon));
const hasHeader = computed(() =>
	Boolean(props.title || props.description || headerImage.value || headerIcon.value),
);
</script>

<template>
  <div class="space-y-6">
    <header
      v-if="hasHeader"
      class="flex items-center gap-4">
      <div
        v-if="headerImage || headerIcon"
        class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl"
        :class="headerImage ? 'bg-gray-100 dark:bg-white/5' : 'bg-primary/10 text-primary'">
        <img
          v-if="headerImage"
          :src="headerImage"
          alt=""
          class="h-full w-full object-cover">
        <LucideIcon
          v-else-if="headerIcon"
          :name="headerIcon"
          class="h-6 w-6" />
      </div>
      <div>
        <h1
          v-if="title"
          class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">
          {{ title }}
        </h1>
        <p
          v-if="description"
          class="text-sm text-gray-500 dark:text-gray-400">
          {{ description }}
        </p>
      </div>
    </header>

    <!-- `dui-html` (assets/css/main.css) supplies the typography. Tailwind's reset
         strips headings and lists back to plain text, so server markup rendered
         with no styling at all would come out as an undifferentiated wall. -->
    <div
      class="dui-html card p-5"
      v-html="safeHtml" />
  </div>
</template>
