<script setup lang="ts">
/**
 * Donut, pie and radial — the three slice charts (NUXT_INTEGRATION.md §12.3).
 *
 * All three are the same `stroke-dasharray` trick, which is why they are one
 * component: a full circle per slice, its stroke dashed to exactly that slice's
 * share of the circumference and offset past the slices before it. One
 * `<circle>` per slice, no arc-path trigonometry, and no edge case at 100%
 * (where a real `A` arc path collapses to zero length and disappears).
 *
 * What differs between them is two numbers and a layout:
 *   • donut  — a thin ring with the total in the middle
 *   • pie    — the same, with stroke-width = the radius, so the hole closes
 *   • radial — one concentric track per slice, each measured against the total
 */
import { computed, ref } from "vue";
import type { DashboardChartWidget } from "../../../types/DynamicDashboard";
import { arcSlices, colorAt, formatValue } from "../../../utils/chartGeometry";
import { useDynamicUi } from "../../../context";

const props = defineProps<{ widget: DashboardChartWidget }>();

const { config, navigate } = useDynamicUi();

const hovered = ref<number | null>(null);

const slices = computed(() => props.widget.slices ?? []);
const isPie = computed(() => props.widget.chart === "pie");
const isRadial = computed(() => props.widget.chart === "radial");
const showLegend = computed(() => props.widget.showLegend !== false);

const total = computed(() =>
	slices.value.reduce((sum, s) => sum + (Number(s.value) || 0), 0),
);

const RADIUS = 50;
// A pie is a donut whose stroke is as thick as its radius: the stroke is centred
// on the circle, so a width of `2 * RADIUS` would overshoot the viewBox, and
// exactly `RADIUS` fills to the middle and no further.
const ringWidth = computed(() => (isPie.value ? RADIUS : 16));

const ring = computed(() => arcSlices(slices.value, RADIUS));

/**
 * Radial tracks: each slice gets its OWN circle at a decreasing radius, drawn
 * from 0 rather than stacked. So the arcs are comparable at a glance — the
 * question a radial chart answers is "how far along is each of these", not "how
 * do they add up", which is the donut's question.
 */
// Capped at three rings. Each track steps 14 units inward, so a fourth would sit at
// r=8 and a fifth at r=-6 — and a negative `r` is an SVG error that drops the element
// silently, i.e. a slice that is simply missing with nothing in the console. Three is
// also about as many concentric arcs as are readable at 176px.
const MAX_TRACKS = 3;

const radialRows = computed(() =>
	slices.value.map((slice, index) => {
		const radius = RADIUS - index * 14;
		const circumference = 2 * Math.PI * radius;
		const fraction = total.value ? (Number(slice.value) || 0) / total.value : 0;
		return {
			...slice,
			index,
			radius,
			fraction,
			color: colorAt(slice.color, index),
			circumference,
			dashArray: `${fraction * circumference} ${circumference}`,
		};
	}),
);

/** Only the first three are DRAWN; the rest still get a legend row below. */
const tracks = computed(() => radialRows.value.slice(0, MAX_TRACKS));

const legend = computed(() => (isRadial.value ? radialRows.value : ring.value));

const amount = (value: number) =>
	formatValue(value, {
		prefix: props.widget.valuePrefix,
		suffix: props.widget.valueSuffix,
		locale: config.locale,
	});

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

function open(link?: string): void {
	if (link) navigate(link);
}
</script>

<template>
  <div class="flex flex-col items-center gap-6 sm:flex-row sm:justify-around">
    <div class="relative h-44 w-44 shrink-0">
      <!-- -90° so the first slice starts at twelve o'clock; a dasharray ring
           otherwise starts at three, which reads as an arbitrary rotation. -->
      <svg
        class="h-full w-full -rotate-90"
        viewBox="0 0 120 120">
        <template v-if="isRadial">
          <g
            v-for="track in tracks"
            :key="`track-${track.index}`">
            <circle
              cx="60"
              cy="60"
              :r="track.radius"
              fill="none"
              class="text-gray-100 dark:text-white/10"
              stroke="currentColor"
              stroke-width="10" />
            <circle
              cx="60"
              cy="60"
              :r="track.radius"
              fill="none"
              :stroke="track.color"
              stroke-width="10"
              :stroke-dasharray="track.dashArray"
              stroke-linecap="round"
              class="cursor-pointer transition-opacity duration-300"
              :class="{ 'opacity-40': hovered !== null && hovered !== track.index }"
              @mouseenter="hovered = track.index"
              @mouseleave="hovered = null"
              @click="open(track.link)" />
          </g>
        </template>

        <template v-else>
          <circle
            cx="60"
            cy="60"
            :r="RADIUS"
            fill="none"
            class="text-gray-100 dark:text-white/10"
            stroke="currentColor"
            :stroke-width="ringWidth" />
          <circle
            v-for="seg in ring"
            :key="`seg-${seg.index}`"
            cx="60"
            cy="60"
            :r="RADIUS"
            fill="none"
            :stroke="seg.color"
            :stroke-width="ringWidth"
            :stroke-dasharray="seg.dashArray"
            :stroke-dashoffset="seg.dashOffset"
            stroke-linecap="butt"
            class="origin-center cursor-pointer transition-all duration-300"
            :class="{ 'scale-105': hovered === seg.index, 'opacity-40': hovered !== null && hovered !== seg.index }"
            @mouseenter="hovered = seg.index"
            @mouseleave="hovered = null"
            @click="open(seg.link)" />
        </template>
      </svg>

      <!-- A pie has no hole to put this in, and a radial's middle is the last
           track — so the centre total is the donut's alone. -->
      <div
        v-if="!isPie && !isRadial"
        class="absolute inset-0 flex flex-col items-center justify-center">
        <span class="text-2xl font-extrabold text-gray-900 dark:text-white">
          {{ amount(hovered !== null ? Number(ring[hovered]?.value ?? 0) : total) }}
        </span>
        <span class="max-w-[7rem] truncate text-xs text-gray-500 dark:text-gray-400">
          {{ hovered !== null ? ring[hovered]?.label : (widget.centerLabel || "") }}
        </span>
      </div>
    </div>

    <ul
      v-if="showLegend"
      class="w-full space-y-2 sm:w-auto sm:min-w-[11rem]">
      <li
        v-for="seg in legend"
        :key="`legend-${seg.index}`"
        class="flex items-center justify-between gap-6 rounded-lg px-2 py-1 transition-colors"
        :class="[
          { 'bg-gray-100 dark:bg-white/5': hovered === seg.index },
          seg.link ? 'cursor-pointer' : '',
        ]"
        @mouseenter="hovered = seg.index"
        @mouseleave="hovered = null"
        @click="open(seg.link)">
        <span class="flex min-w-0 items-center gap-2">
          <span
            class="h-2.5 w-2.5 shrink-0 rounded-full"
            :style="{ backgroundColor: seg.color }" />
          <span class="truncate text-sm text-gray-600 dark:text-gray-300">{{ seg.label }}</span>
        </span>
        <span class="flex shrink-0 items-center gap-2 text-sm">
          <span class="font-semibold text-gray-900 dark:text-white">{{ amount(Number(seg.value) || 0) }}</span>
          <span class="text-xs text-gray-400">{{ percent(seg.fraction) }}</span>
        </span>
      </li>
    </ul>
  </div>
</template>
