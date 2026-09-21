<script setup lang="ts">
/**
 * Line and area charts, one or many series (NUXT_INTEGRATION.md §12.3).
 *
 * Plain SVG in a 0..100 viewBox stretched to the container, so the plot fills
 * whatever grid cell the widget landed in. Strokes stay their nominal weight via
 * `vector-effect="non-scaling-stroke"`; anything that must NOT stretch — the
 * hover dots, the tooltip — is an HTML element positioned in percentages over
 * the top, because a circle in a stretched viewBox comes out an ellipse.
 *
 * `useId()` is what keeps the gradient `<defs>` unique: two area charts on one
 * dashboard with the same `id` means the second one silently paints with the
 * first one's colour.
 */
import { computed, ref, useId } from "vue";
import type { DashboardChartWidget } from "../../../types/DynamicDashboard";
import {
	alignSeries,
	areaPath,
	colorAt,
	formatValue,
	plotPoints,
	smoothPath,
	valueBounds,
} from "../../../utils/chartGeometry";
import { useDynamicUi } from "../../../context";

const props = defineProps<{ widget: DashboardChartWidget }>();

const { config } = useDynamicUi();

const uid = useId();
const hovered = ref<number | null>(null);

const labels = computed(() => props.widget.labels ?? []);
const filled = computed(() => props.widget.chart === "area");
const height = computed(() => props.widget.height ?? 240);
const showGrid = computed(() => props.widget.showGrid !== false);

const series = computed(() => alignSeries(props.widget.series ?? [], labels.value.length));
const bounds = computed(() => valueBounds(series.value));
const showLegend = computed(() => props.widget.showLegend ?? series.value.length > 1);

/** One entry per series: its colour and the two paths that draw it. */
const plots = computed(() =>
	series.value.map((s, index) => {
		const points = plotPoints(s.data, bounds.value, labels.value.length);
		return {
			name: s.name,
			dashed: Boolean(s.dashed),
			color: colorAt(s.color, index),
			line: smoothPath(points),
			// Only a single-series chart gets a fill. Stacking translucent washes
			// from three series produces a muddy band nobody can read a value off,
			// and the lines alone are what the reader is actually comparing.
			area: filled.value && series.value.length === 1 ? areaPath(points) : "",
			points,
		};
	}),
);

/** The x positions the hover columns snap to — shared by every series. */
const columns = computed(() =>
	labels.value.map((label, index) => ({
		label,
		x: labels.value.length <= 1 ? 50 : (index / (labels.value.length - 1)) * 100,
	})),
);

const tip = (value: number | null) =>
	value == null
		? "—"
		: formatValue(value, {
				prefix: props.widget.valuePrefix,
				suffix: props.widget.valueSuffix,
				locale: config.locale,
			});

const GRID_LINES = [6, 28, 50, 72, 94];
</script>

<template>
  <div>
    <!-- LTR even in an RTL panel: a time axis reads left-to-right in both, and
         mirroring it puts January on the right of December. -->
    <div dir="ltr">
      <div
        class="relative w-full"
        :style="{ height: `${height}px` }">
        <svg
          class="absolute inset-0 h-full w-full overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true">
          <defs>
            <linearGradient
              v-for="(plot, i) in plots"
              :key="`grad-${i}`"
              :id="`dui-area-${uid}-${i}`"
              x1="0"
              y1="0"
              x2="0"
              y2="1">
              <stop
                offset="0%"
                :stop-color="plot.color"
                stop-opacity="0.35" />
              <stop
                offset="100%"
                :stop-color="plot.color"
                stop-opacity="0" />
            </linearGradient>
          </defs>

          <line
            v-for="y in (showGrid ? GRID_LINES : [])"
            :key="`grid-${y}`"
            x1="0"
            :y1="y"
            x2="100"
            :y2="y"
            class="text-gray-200 dark:text-white/10"
            stroke="currentColor"
            stroke-width="1"
            stroke-dasharray="3 4"
            vector-effect="non-scaling-stroke" />

          <template
            v-for="(plot, i) in plots"
            :key="`plot-${i}`">
            <path
              v-if="plot.area"
              :d="plot.area"
              :fill="`url(#dui-area-${uid}-${i})`" />
            <path
              v-if="plot.line"
              :d="plot.line"
              fill="none"
              :stroke="plot.color"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              :stroke-dasharray="plot.dashed ? '6 5' : undefined"
              vector-effect="non-scaling-stroke" />
          </template>
        </svg>

        <!-- Dots: HTML, so they stay circular in the stretched viewBox. -->
        <div class="pointer-events-none absolute inset-0">
          <template
            v-for="(plot, i) in plots"
            :key="`dots-${i}`">
            <span
              v-for="p in plot.points.filter((pt) => pt.value !== null)"
              :key="`dot-${i}-${p.index}`"
              class="absolute block -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 transition-all duration-150 dark:bg-gray-900"
              :class="hovered === p.index ? 'h-3.5 w-3.5' : 'h-2 w-2'"
              :style="{ left: `${p.x}%`, top: `${p.y}%`, '--tw-ring-color': plot.color }" />
          </template>
        </div>

        <!-- Hover columns: one full-height hit area per label, so the tooltip
             appears anywhere in the column rather than only on the 8px dot. -->
        <div class="absolute inset-0 flex">
          <div
            v-for="(col, i) in columns"
            :key="`hit-${i}`"
            class="relative h-full flex-1"
            @mouseenter="hovered = i"
            @mouseleave="hovered = null">
            <div
              v-if="hovered === i"
              class="pointer-events-none absolute bottom-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg dark:bg-gray-700">
              <span class="block text-[10px] font-normal text-gray-300">{{ col.label }}</span>
              <span
                v-for="(plot, s) in plots"
                :key="`tip-${s}`"
                class="flex items-center gap-1.5">
                <span
                  v-if="plots.length > 1"
                  class="h-1.5 w-1.5 rounded-full"
                  :style="{ backgroundColor: plot.color }" />
                {{ tip(plot.points[i]?.value ?? null) }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="mt-3 flex justify-between gap-1 px-1 text-xs text-gray-400 dark:text-gray-500">
        <span
          v-for="(label, i) in labels"
          :key="`x-${i}`"
          class="flex-1 truncate text-center">{{ label }}</span>
      </div>
    </div>

    <ul
      v-if="showLegend"
      class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <li
        v-for="(plot, i) in plots"
        :key="`legend-${i}`"
        class="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
        <span
          class="h-2 w-2 rounded-full"
          :style="{ backgroundColor: plot.color }" />
        {{ plot.name }}
      </li>
    </ul>
  </div>
</template>
