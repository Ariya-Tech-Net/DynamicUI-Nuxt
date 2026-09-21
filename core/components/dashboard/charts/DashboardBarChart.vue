<script setup lang="ts">
/**
 * Bars — grouped, stacked, or horizontal (NUXT_INTEGRATION.md §12.3).
 *
 * Flexbox and percentage heights rather than SVG, unlike the line chart. A bar
 * is a rectangle, and a rectangle in a stretched `preserveAspectRatio="none"`
 * viewBox has stretched corner radii and a stretched border — the two things a
 * bar actually needs to keep. CSS gives both for free, and gets the transition
 * on height as well.
 */
import { computed, ref } from "vue";
import type { DashboardChartWidget } from "../../../types/DynamicDashboard";
import { alignSeries, colorAt, formatValue, valueBounds } from "../../../utils/chartGeometry";
import { useDynamicUi } from "../../../context";

const props = defineProps<{ widget: DashboardChartWidget }>();

const { config } = useDynamicUi();

const hovered = ref<string | null>(null);

const horizontal = computed(() => props.widget.chart === "horizontal_bar");
const stacked = computed(() => props.widget.chart === "stacked_bar");
const labels = computed(() => props.widget.labels ?? []);
const height = computed(() => props.widget.height ?? 240);

const series = computed(() => alignSeries(props.widget.series ?? [], labels.value.length));
const bounds = computed(() => valueBounds(series.value, stacked.value));
const showLegend = computed(() => props.widget.showLegend ?? series.value.length > 1);

const colors = computed(() => series.value.map((s, i) => colorAt(s.color, i)));

/** One entry per x label, each carrying its per-series segments. */
const groups = computed(() =>
	labels.value.map((label, index) => {
		const values = series.value.map((s) => {
			const raw = s.data[index];
			return raw == null || !Number.isFinite(Number(raw)) ? null : Number(raw);
		});

		// A horizontal chart lays its segments out along ONE shared track, so with
		// more than one series they have to be shares of that row's own total —
		// measured against the global max they would sum past 100% and spill out of
		// the rail. A single series (the normal case) still reads against the max,
		// which is what makes the rows comparable to each other.
		const rowTotal = values.reduce<number>((sum, v) => sum + Math.abs(v ?? 0), 0);
		const denominator =
			horizontal.value && series.value.length > 1 ? rowTotal || 1 : bounds.value.max || 1;

		return {
			label,
			total: rowTotal,
			bars: series.value.map((s, si) => {
				const value = values[si];
				return {
					key: `${index}-${si}`,
					name: s.name,
					color: colors.value[si],
					value,
					// Minimum 2% so a small-but-nonzero value stays visible. A true zero
					// gets 0% — a sliver where there is no data is the one thing a bar
					// chart must not draw.
					size: value ? `${Math.max((Math.abs(value) / denominator) * 100, 2)}%` : "0%",
				};
			}),
		};
	}),
);

const tip = (value: number | null) =>
	value == null
		? "—"
		: formatValue(value, {
				prefix: props.widget.valuePrefix,
				suffix: props.widget.valueSuffix,
				locale: config.locale,
			});
</script>

<template>
  <div>
    <!-- ── Horizontal: one labelled row per group ───────────────────────────── -->
    <div
      v-if="horizontal"
      class="space-y-3">
      <div
        v-for="group in groups"
        :key="group.label">
        <div class="mb-1 flex items-baseline justify-between gap-3 text-xs">
          <span class="truncate text-gray-600 dark:text-gray-300">{{ group.label }}</span>
          <!-- One series: that series' value. Several: the row's total, since the
               segments are shares of it — printing only the first would label the
               row with a number that is visibly not the length of the bar. -->
          <span class="shrink-0 font-semibold text-gray-900 dark:text-white">
            {{ tip(series.length > 1 ? group.total : (group.bars[0]?.value ?? null)) }}
          </span>
        </div>
        <!-- LTR even in an RTL panel: the bars are a magnitude scale read from a
             zero origin, and mirroring it puts the origin on the right while the
             vertical chart next to it keeps its origin on the left. -->
        <div
          dir="ltr"
          class="flex h-2.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
          <div
            v-for="bar in group.bars"
            :key="bar.key"
            class="h-full transition-all duration-500 ease-out first:rounded-s-full last:rounded-e-full"
            :style="{ width: bar.size, backgroundColor: bar.color }"
            :title="`${bar.name ? bar.name + ': ' : ''}${tip(bar.value)}`" />
        </div>
      </div>
    </div>

    <!-- ── Vertical: grouped or stacked columns ─────────────────────────────── -->
    <div
      v-else
      dir="ltr">
      <div
        class="flex items-end gap-2 sm:gap-3"
        :style="{ height: `${height}px` }">
        <div
          v-for="(group, i) in groups"
          :key="`g-${i}`"
          class="relative flex h-full min-w-0 flex-1 flex-col justify-end"
          @mouseenter="hovered = String(i)"
          @mouseleave="hovered = null">
          <div
            v-show="hovered === String(i)"
            class="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 space-y-0.5 whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg dark:bg-gray-700">
            <span class="block text-[10px] font-normal text-gray-300">{{ group.label }}</span>
            <span
              v-for="bar in group.bars"
              :key="`tip-${bar.key}`"
              class="flex items-center gap-1.5">
              <span
                v-if="group.bars.length > 1"
                class="h-1.5 w-1.5 rounded-full"
                :style="{ backgroundColor: bar.color }" />
              {{ tip(bar.value) }}
            </span>
          </div>

          <!-- Stacked: one column, segments piled bottom-up (column-reverse, so
               the FIRST series sits at the base where the reader expects it). -->
          <div
            v-if="stacked"
            class="flex h-full w-full flex-col-reverse justify-start overflow-hidden rounded-t-lg">
            <div
              v-for="bar in group.bars"
              :key="bar.key"
              class="w-full shrink-0 transition-all duration-500 ease-out"
              :style="{ height: bar.size, backgroundColor: bar.color }" />
          </div>

          <!-- Grouped: one column per series, side by side. -->
          <div
            v-else
            class="flex h-full w-full items-end gap-1">
            <div
              v-for="bar in group.bars"
              :key="bar.key"
              class="min-w-0 flex-1 rounded-t-lg shadow-sm transition-all duration-500 ease-out"
              :class="hovered === String(i) ? 'opacity-100 brightness-110' : 'opacity-90'"
              :style="{ height: bar.size, backgroundColor: bar.color }" />
          </div>
        </div>
      </div>

      <div class="mt-3 flex gap-2 px-0.5 text-xs text-gray-400 dark:text-gray-500 sm:gap-3">
        <span
          v-for="(group, i) in groups"
          :key="`x-${i}`"
          class="min-w-0 flex-1 truncate text-center">{{ group.label }}</span>
      </div>
    </div>

    <ul
      v-if="showLegend"
      class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <li
        v-for="(s, i) in series"
        :key="`legend-${i}`"
        class="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
        <span
          class="h-2 w-2 rounded-full"
          :style="{ backgroundColor: colors[i] }" />
        {{ s.name }}
      </li>
    </ul>
  </div>
</template>
