<script setup lang="ts">
/**
 * One KPI tile (NUXT_INTEGRATION.md §12.1).
 *
 * Figure, trend chip and an optional sparkline, in an accent the backend picks
 * from the shared `BadgeColor` names. The accent classes below are LITERAL: a
 * computed `from-${color}-500` is exactly what Tailwind's scanner cannot see, so
 * every tile would come out grey in a production build and look fine in dev.
 */
import { computed } from "vue";
import type { DashboardStat } from "../../types/DynamicDashboard";
import LucideIcon from "../base/LucideIcon.vue";
import { formatValue, plotPoints, smoothPath, valueBounds } from "../../utils/chartGeometry";
import { useDynamicUi } from "../../context";
import { intlLocale } from "../../utils/formatDate";

const props = defineProps<{ stat: DashboardStat }>();

const { tr, navigate, config } = useDynamicUi();

interface Accent {
	tile: string;
	spark: string;
}

const ACCENTS: Record<string, Accent> = {
	gray: { tile: "from-gray-500 to-gray-400", spark: "#6b7280" },
	red: { tile: "from-red-500 to-rose-400", spark: "#ef4444" },
	orange: { tile: "from-orange-500 to-orange-400", spark: "#f97316" },
	amber: { tile: "from-amber-500 to-amber-400", spark: "#f59e0b" },
	yellow: { tile: "from-yellow-500 to-yellow-400", spark: "#eab308" },
	lime: { tile: "from-lime-500 to-lime-400", spark: "#84cc16" },
	green: { tile: "from-green-500 to-emerald-400", spark: "#22c55e" },
	emerald: { tile: "from-emerald-500 to-emerald-400", spark: "#10b981" },
	teal: { tile: "from-teal-500 to-teal-400", spark: "#14b8a6" },
	cyan: { tile: "from-cyan-500 to-cyan-400", spark: "#06b6d4" },
	blue: { tile: "from-blue-500 to-blue-400", spark: "#3b82f6" },
	indigo: { tile: "from-indigo-500 to-indigo-400", spark: "#6366f1" },
	violet: { tile: "from-violet-500 to-violet-400", spark: "#8b5cf6" },
	purple: { tile: "from-purple-500 to-purple-400", spark: "#a855f7" },
	pink: { tile: "from-pink-500 to-pink-400", spark: "#ec4899" },
	rose: { tile: "from-rose-500 to-rose-400", spark: "#f43f5e" },
};

// No accent sent ⇒ the BRAND, not a grey. A dashboard whose backend says nothing
// about colour should look like the product it is part of.
const BRAND_ACCENT: Accent = {
	tile: "from-primary to-primary-light",
	spark: "var(--color-primary, #4f46e5)",
};

const accent = computed<Accent>(() =>
	props.stat.color ? (ACCENTS[props.stat.color] ?? BRAND_ACCENT) : BRAND_ACCENT,
);

const display = computed(() =>
	formatValue(props.stat.value, {
		prefix: props.stat.prefix,
		suffix: props.stat.suffix,
		// From the DI config, not the runtime default: `toLocaleString()` with no
		// locale resolves against the ENVIRONMENT, and the server's is not the
		// browser's — which renders "1,240" on one side and "١٬٢٤٠" on the other,
		// i.e. a hydration mismatch on the most prominent number on the page.
		locale: intlLocale(config.locale),
	}),
);

const hasTrend = computed(() => typeof props.stat.trend === "number");
const trendUp = computed(() => (props.stat.trend ?? 0) >= 0);

/** The sparkline's line and its closed fill, in the shared 0..100 viewBox. */
const spark = computed(() => {
	const data = props.stat.sparkline;
	if (!Array.isArray(data) || data.length < 2) return null;

	const series = [{ name: "", data }];
	const points = plotPoints(data, valueBounds(series));
	const line = smoothPath(points);
	if (!line) return null;

	return { line, area: `${line} L 100 100 L ${points[0].x} 100 Z` };
});

function open(): void {
	if (props.stat.link) navigate(props.stat.link);
}
</script>

<template>
  <component
    :is="stat.link ? 'button' : 'div'"
    :type="stat.link ? 'button' : undefined"
    class="dashboard-card relative block w-full overflow-hidden p-5 text-start transition-all duration-300"
    :class="stat.link
      ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-primary/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
      : ''"
    @click="open">
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0">
        <p class="truncate text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {{ stat.label }}
        </p>
        <p class="mt-1 text-2xl font-extrabold text-gray-900 dark:text-white">
          {{ display }}
        </p>

        <div
          v-if="hasTrend"
          class="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          <span
            class="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold"
            :class="trendUp
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
              : 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'">
            <LucideIcon
              :name="trendUp ? 'TrendingUp' : 'TrendingDown'"
              class="h-3 w-3" />
            {{ Math.abs(stat.trend as number) }}%
          </span>
          <span class="text-gray-400 dark:text-gray-500">
            {{ stat.trendLabel || tr("ui.vs_previous_period", "vs previous period") }}
          </span>
        </div>
      </div>

      <div
        v-if="stat.icon"
        class="flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br p-3 shadow-lg"
        :class="accent.tile">
        <LucideIcon
          :name="stat.icon"
          icon-classes="text-white"
          class="h-6 w-6" />
      </div>
    </div>

    <!-- Bled to the card's edges: a sparkline is a texture, not a chart, and
         inset it reads as a second (unlabelled) plot competing with the figure. -->
    <svg
      v-if="spark"
      class="pointer-events-none mt-4 -mb-5 -mx-5 h-10 w-[calc(100%+2.5rem)]"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true">
      <path
        :d="spark.area"
        :fill="accent.spark"
        fill-opacity="0.14" />
      <path
        :d="spark.line"
        fill="none"
        :stroke="accent.spark"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        vector-effect="non-scaling-stroke" />
    </svg>
  </component>
</template>
