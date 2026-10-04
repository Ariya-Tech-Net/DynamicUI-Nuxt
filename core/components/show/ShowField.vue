<script setup lang="ts">
import { computed, ref } from "vue";
import type { ShowField } from "../../types/DynamicShow";
import LucideIcon from "../base/LucideIcon.vue";
import StarRating from "../base/StarRating.vue";
import OnlineStatusDot from "../base/OnlineStatusDot.vue";
import ImageLightbox from "../base/ImageLightbox.vue";
import MapTracker from "../map/MapTracker.vue";
import { useDynamicUi } from "../../context";

const props = withDefaults(
	defineProps<{
		field: ShowField;
		// Render only the value (no label) — used for table cells.
		bare?: boolean;
	}>(),
	{ bare: false },
);

const { formatDate, navigate, tr, config } = useDynamicUi();

const value = computed(() => props.field.value);

// Click an image field to open it in the full-screen viewer (zoom / rotate /
// download) — the same lightbox the edit form's image input uses.
const lightboxOpen = ref(false);

// A `map` field's value is a { lat, lng } point — only render the map when it's
// a valid pair (null/invalid ⇒ hide the map, per §6.3).
const mapPoint = computed<{ lat: number; lng: number } | null>(() => {
	const v = value.value as any;
	return v && Number.isFinite(v.lat) && Number.isFinite(v.lng)
		? { lat: v.lat, lng: v.lng }
		: null;
});
const isEmpty = computed(
	() => value.value === null || value.value === undefined || value.value === "",
);

const formatMoney = (val: unknown): string => {
	const n = typeof val === "number" ? val : Number(String(val ?? "").replace(/[^0-9.\-]/g, ""));
	return Number.isFinite(n)
		? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(n)
		: String(val ?? "");
};

const formatDateTime = (val: unknown): string => {
	if (!val) {
		return "";
	}
	const d = new Date(val as string);
	// The host's language — see formatDate().
	return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString(config.locale || undefined);
};

const badgeStyle = computed(() =>
	props.field.badge
		? { backgroundColor: props.field.badge.background_color, color: props.field.badge.text_color }
		: {},
);

const tags = computed(() => (Array.isArray(value.value) ? (value.value as unknown[]) : []));

// A boolean's value is a two-word pill — stacking it under its own label wastes a
// whole row and reads as a heading with nothing under it. Put the two on one line
// (label start, value end) instead of the default label-above-value block.
const isInline = computed(() => !props.bare && props.field.type === "boolean");

// External = absolute http(s) URL on a different origin (open in a new tab).
const isExternal = (href?: string) =>
	!!href &&
	/^https?:\/\//.test(href) &&
	(typeof window === "undefined" || !href.startsWith(window.location.origin));

const toInternal = (href: string): string => {
	try {
		const base = typeof window !== "undefined" ? window.location.origin : undefined;
		const url = new URL(href, base);
		return url.pathname + url.search + url.hash;
	} catch {
		return href;
	}
};

// SPA-navigate internal links; let the browser handle external / new-tab /
// modifier clicks normally (the real `href` is kept for those).
const onLinkClick = (event: MouseEvent, href?: string) => {
	if (!href || isExternal(href)) {
		return;
	}
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
		return;
	}
	event.preventDefault();
	navigate(toInternal(href));
};
</script>

<template>
  <!-- A boolean's value is a two-word pill, so it sits on the same LINE as its label
       rather than stacked under it. Next to each other — not `justify-between`, which
       flung the pill to the far edge of the grid cell and left a gulf of whitespace
       between a label and the value it belongs to. -->
  <div :class="bare ? '' : (isInline ? 'flex items-center gap-2' : 'space-y-1')">
    <!-- Label -->
    <div
      v-if="!bare"
      class="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500"
      :class="isInline ? 'shrink-0' : ''">
      <LucideIcon
        v-if="field.icon"
        :name="field.icon"
        icon-classes="text-gray-400"
        class="h-3.5 w-3.5" />
      <span>{{ field.label }}</span>
    </div>

    <!-- Value -->
    <div class="text-sm text-gray-900 dark:text-gray-100">
      <OnlineStatusDot
        v-if="field.status !== undefined"
        :value="field.status"
        :labels="field.status_labels"
        :show-label="false"
        class="me-2 align-middle" />
      <span
        v-if="isEmpty && field.type !== 'boolean'"
        class="text-gray-400">—</span>

      <template v-else>
        <!-- badge -->
        <span
          v-if="field.type === 'badge'"
          class="ui-badge px-2.5 py-0.5 text-xs"
          :style="badgeStyle">{{ value }}</span>

        <!-- boolean -->
        <span
          v-else-if="field.type === 'boolean'"
          class="inline-flex items-center gap-1 font-medium"
          :class="value ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-500'">
          <LucideIcon
            :name="value ? 'CircleCheck' : 'CircleX'"
            :icon-classes="value ? 'text-emerald-500' : 'text-gray-400'"
            class="h-4 w-4" />
          {{ value ? tr("ui.yes", "Yes") : tr("ui.no", "No") }}
        </span>

        <!-- money — formatted amount with the column/field `currency` appended -->
        <span
          v-else-if="field.type === 'money'"
          class="font-semibold tabular-nums">{{ formatMoney(value) }}<span
            v-if="field.currency"
            class="ms-1 text-gray-500 dark:text-gray-400">{{ field.currency }}</span></span>

        <!-- number -->
        <span
          v-else-if="field.type === 'number'"
          class="tabular-nums">{{ value }}</span>

        <!-- date / datetime -->
        <span v-else-if="field.type === 'date'">{{ formatDate(String(value)) }}</span>
        <span v-else-if="field.type === 'datetime'">{{ formatDateTime(value) }}</span>

        <!-- link -->
        <a
          v-else-if="field.type === 'link'"
          :href="field.href"
          :target="isExternal(field.href) ? '_blank' : undefined"
          :rel="isExternal(field.href) ? 'noopener noreferrer' : undefined"
          class="font-medium text-primary hover:underline"
          @click="onLinkClick($event, field.href)">{{ value }}</a>

        <!-- email -->
        <a
          v-else-if="field.type === 'email'"
          :href="`mailto:${value}`"
          class="font-medium text-primary hover:underline">{{ value }}</a>

        <!-- phone -->
        <a
          v-else-if="field.type === 'phone'"
          dir="ltr"
          :href="`tel:${value}`"
          class="font-medium text-primary hover:underline">{{ value }}</a>

        <!-- image — click to open the full-screen viewer (same as the edit form) -->
        <template v-else-if="field.type === 'image'">
          <button
            type="button"
            class="group relative block h-16 w-16 overflow-hidden rounded-lg ring-1 ring-black/5 transition hover:ring-primary/40"
            :title="tr('common.view', 'View')"
            @click="lightboxOpen = true">
            <img
              :src="String(value)"
              :alt="field.label"
              class="h-full w-full object-cover">
            <span class="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
              <LucideIcon
                name="Eye"
                icon-classes="text-white"
                class="h-5 w-5" />
            </span>
          </button>
          <ImageLightbox
            :open="lightboxOpen"
            :src="String(value)"
            :name="field.label"
            @close="lightboxOpen = false" />
        </template>

        <!-- color -->
        <span
          v-else-if="field.type === 'color'"
          class="inline-flex items-center gap-2">
          <span
            class="h-4 w-4 rounded-full ring-1 ring-black/10"
            :style="{ backgroundColor: String(value) }" />
          <span class="tabular-nums">{{ value }}</span>
        </span>

        <!-- rating -->
        <StarRating
          v-else-if="field.type === 'rating'"
          :value="value as number"
          :max="field.max ?? 5"
          show-value />

        <!-- tags -->
        <span
          v-else-if="field.type === 'tags'"
          class="flex flex-wrap gap-1">
          <span
            v-for="(tag, i) in tags"
            :key="i"
            class="ui-badge ui-badge--secondary px-2 py-0.5 text-xs">{{ tag }}</span>
        </span>

        <!-- map (read-only location pin) — Google when keyed, else free OSM.
             Fills its grid cell so a colSpan-2 map actually spans the full row. -->
        <MapTracker
          v-else-if="field.type === 'map' && mapPoint"
          :destination="mapPoint"
          height="200px"
          class="w-full" />
        <span
          v-else-if="field.type === 'map'"
          class="text-gray-400">—</span>

        <!-- html (trusted, server-rendered) -->
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div
          v-else-if="field.type === 'html'"
          class="prose prose-sm max-w-none dark:prose-invert"
          v-html="value" />

        <!-- text (default) -->
        <span v-else>{{ value }}</span>
      </template>
    </div>
  </div>
</template>
