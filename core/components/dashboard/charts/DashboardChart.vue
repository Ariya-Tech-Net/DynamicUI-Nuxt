<script setup lang="ts">
/**
 * Picks the renderer for a `chart` widget's `chart` kind (NUXT_INTEGRATION.md §12.3).
 *
 * Three components cover eight kinds, split by how they are DRAWN rather than by
 * what they are called: SVG paths for lines, CSS boxes for bars, dasharray rings
 * for slices. A kind this build does not know renders the empty state rather than
 * nothing at all — a newer backend is a normal deployment state, and a blank card
 * with no explanation is the one outcome that looks like a frontend bug.
 */
import { computed } from "vue";
import type { DashboardChartWidget } from "../../../types/DynamicDashboard";
import DashboardLineChart from "./DashboardLineChart.vue";
import DashboardBarChart from "./DashboardBarChart.vue";
import DashboardArcChart from "./DashboardArcChart.vue";
import LucideIcon from "../../base/LucideIcon.vue";
import { useDynamicUi } from "../../../context";

const props = defineProps<{ widget: DashboardChartWidget }>();

const { tr } = useDynamicUi();

const kind = computed(() => props.widget.chart);

const isLine = computed(() => kind.value === "line" || kind.value === "area");
const isBar = computed(() =>
	["bar", "stacked_bar", "horizontal_bar"].includes(kind.value),
);
const isArc = computed(() => ["donut", "pie", "radial"].includes(kind.value));

/**
 * Whether there is anything to draw.
 *
 * A chart with no data is not an error — a brand-new tenant has no revenue yet —
 * so it gets a quiet empty state instead of an axis with nothing on it, which
 * reads as a chart that failed to load.
 */
const hasData = computed(() => {
	if (isArc.value) return (props.widget.slices ?? []).length > 0;
	return (
		(props.widget.labels ?? []).length > 0 &&
		(props.widget.series ?? []).some((s) => (s.data ?? []).some((v) => v != null))
	);
});
</script>

<template>
  <div
    v-if="!hasData"
    class="flex flex-col items-center justify-center gap-2 py-12 text-gray-400 dark:text-gray-500">
    <LucideIcon
      name="ChartNoAxesColumn"
      class="h-8 w-8 opacity-60" />
    <span class="text-sm">{{ tr("ui.no_data", "No data yet") }}</span>
  </div>

  <DashboardLineChart
    v-else-if="isLine"
    :widget="widget" />
  <DashboardBarChart
    v-else-if="isBar"
    :widget="widget" />
  <DashboardArcChart
    v-else-if="isArc"
    :widget="widget" />

  <div
    v-else
    class="flex flex-col items-center justify-center gap-2 py-12 text-gray-400 dark:text-gray-500">
    <LucideIcon
      name="CircleHelp"
      class="h-8 w-8 opacity-60" />
    <span class="text-sm">{{ tr("ui.unsupported_chart", "This chart type is not supported by this version.") }}</span>
  </div>
</template>
