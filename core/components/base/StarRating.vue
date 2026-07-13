<script setup lang="ts">
import { computed } from "vue";
import { StarIcon } from "lucide-vue-next";

// The star row, shared by the rating FORM input, the `rating` table/card/tree cell
// and the `rating` show field — so 3-of-5 looks the same everywhere.
//
// Stars are gold (amber), NOT the brand `primary`. A rating is a universally
// understood gold-star convention; painting it pink or green reads as decoration
// rather than a score. This is the one accent in the library that deliberately
// ignores the brand colour.
const props = withDefaults(
	defineProps<{
		/** The score. May be fractional (4.5) — the star is then half-filled. */
		value?: number | string | null;
		/** How many stars in total. */
		max?: number;
		size?: string;
		/** Show "3/5" after the stars. */
		showValue?: boolean;
		/** Emit `select` on click and highlight on hover. */
		interactive?: boolean;
		/** Preview value while hovering (interactive mode only). */
		preview?: number | null;
	}>(),
	{ max: 5, size: "h-4 w-4", showValue: false, interactive: false, preview: null },
);

const emits = defineEmits<{ select: [value: number]; hover: [value: number | null] }>();

const score = computed(() => {
	const raw = props.preview ?? Number(props.value ?? 0);
	return Number.isFinite(raw) ? Math.min(Math.max(raw, 0), props.max) : 0;
});

/** 1 = full, 0.5 = half, 0 = empty — for the star at 1-based position `i`. */
const fillOf = (i: number): number => {
	const filled = score.value - (i - 1);
	if (filled >= 1) {
		return 1;
	}
	return filled >= 0.5 ? 0.5 : 0;
};
</script>

<template>
  <div
    class="flex items-center gap-0.5"
    @mouseleave="interactive && emits('hover', null)">
    <component
      :is="interactive ? 'button' : 'span'"
      v-for="i in max"
      :key="i"
      :type="interactive ? 'button' : undefined"
      class="relative inline-flex shrink-0"
      :class="interactive ? 'cursor-pointer transition hover:scale-110' : ''"
      :aria-label="interactive ? `${i}` : undefined"
      @click="interactive && emits('select', i)"
      @mouseenter="interactive && emits('hover', i)">
      <!-- Empty star underneath… -->
      <StarIcon
        :class="[size, 'text-gray-300 dark:text-gray-600']" />
      <!-- …with the filled one clipped over it. A half star is the same icon
           clipped to 50% width, which is why RTL needs the clip flipped: `start`
           is the right-hand edge there, and an un-flipped half would fill the
           wrong side of the star. -->
      <span
        v-if="fillOf(i) > 0"
        class="absolute inset-0 overflow-hidden rtl:flex rtl:justify-end"
        :style="{ width: fillOf(i) === 1 ? '100%' : '50%' }">
        <StarIcon
          :class="[size, 'fill-amber-400 text-amber-400']" />
      </span>
    </component>

    <span
      v-if="showValue"
      class="ms-1.5 text-xs font-medium tabular-nums text-gray-500 dark:text-gray-400">
      {{ score }}/{{ max }}
    </span>
  </div>
</template>
