<script setup lang="ts">
/**
 * A whole server-composed dashboard (NUXT_INTEGRATION.md §12).
 *
 * KPI tiles, then a 12-column widget grid. The host passes the schema and, if
 * the dashboard polls, a `reload`; everything else — the grid, the charts, the
 * refresh lifecycle — is here, so a second app gets the same dashboard for the
 * cost of a backend resolver.
 *
 * ── Why the span classes are written out ────────────────────────────────────
 * `lg:col-span-${n}` is invisible to Tailwind's scanner, so a computed class
 * would be purged and every widget would render full width — in production
 * only, while dev looked perfect. Both maps below are written out literally for
 * that reason, the twelve column counts included, and a new width has to be
 * added to them as a literal too.
 *
 * ── Why polling pauses ──────────────────────────────────────────────────────
 * A bare `setInterval` keeps requesting while the tab sits in the background for
 * eight hours, and then shows the interval-old copy for up to N seconds after
 * the operator comes back — the exact moment they most need it current. So the
 * timer skips hidden ticks and a `visibilitychange` fires one refresh
 * immediately on return.
 */
import { computed, onBeforeUnmount, onMounted, watch } from "vue";
import type { DynamicDashboard, WidgetWidth } from "../../types/DynamicDashboard";
import { isDashboardWidget } from "../../types/DynamicDashboard";
import DashboardStatCard from "./DashboardStatCard.vue";
import DashboardWidgetComponent from "./DashboardWidgetComponent.vue";
import LucideIcon from "../base/LucideIcon.vue";
import { iconImageSrc, iconLucideName } from "../../utils/iconSource";
import { useDynamicUi } from "../../context";

const props = withDefaults(
	defineProps<{
		dashboard: DynamicDashboard | null | undefined;
		/**
		 * Re-fetch the dashboard. Required for `refreshInterval` to do anything —
		 * this component never decides WHERE the data comes from, because a §10
		 * dashboard re-resolves its page while a host-routed one hits its own
		 * endpoint, and only the caller knows which it is.
		 */
		reload?: () => unknown | Promise<unknown>;
		/** Hides the built-in header, for a host that draws its own. */
		hideHeader?: boolean;
	}>(),
	{ hideHeader: false },
);

const { tr } = useDynamicUi();

const stats = computed(() => props.dashboard?.stats ?? []);
const widgets = computed(() => (props.dashboard?.widgets ?? []).filter(isDashboardWidget));

const iconImage = computed(() => iconImageSrc(props.dashboard?.icon));
const iconGlyph = computed(() => iconLucideName(props.dashboard?.icon));

const hasHeader = computed(
	() =>
		!props.hideHeader &&
		Boolean(props.dashboard?.title || props.dashboard?.description || props.dashboard?.greeting),
);

/**
 * Literal classes — see the note at the top of this file.
 *
 * Both maps are written out in full, including the twelve counts. It is
 * repetitive and it is the point: a generated `lg:col-span-${n}` is invisible to
 * Tailwind's scanner, so it survives dev (where the JIT sees the class in the
 * browser) and vanishes in production, where every widget comes out full width.
 */
const SPANS: Record<string, string> = {
	quarter: "lg:col-span-3 sm:col-span-3",
	third: "lg:col-span-4 sm:col-span-3",
	half: "lg:col-span-6 sm:col-span-6",
	two_thirds: "lg:col-span-8 sm:col-span-6",
	three_quarters: "lg:col-span-9 sm:col-span-6",
	full: "lg:col-span-12 sm:col-span-6",
};

/**
 * An explicit column count, 1..12 (§12.2).
 *
 * The tablet span is the desktop one HALVED and rounded up, because the tablet
 * grid is 6 columns — so a 12 stays full width, a 5 becomes 3, and a 1 stays 1
 * rather than rounding to nothing. That derivation is exactly what the named
 * fractions exist to avoid having to make, which is why they remain the
 * recommended spelling.
 */
const COLUMN_SPANS: Record<number, string> = {
	1: "lg:col-span-1 sm:col-span-1",
	2: "lg:col-span-2 sm:col-span-1",
	3: "lg:col-span-3 sm:col-span-2",
	4: "lg:col-span-4 sm:col-span-2",
	5: "lg:col-span-5 sm:col-span-3",
	6: "lg:col-span-6 sm:col-span-3",
	7: "lg:col-span-7 sm:col-span-4",
	8: "lg:col-span-8 sm:col-span-4",
	9: "lg:col-span-9 sm:col-span-5",
	10: "lg:col-span-10 sm:col-span-5",
	11: "lg:col-span-11 sm:col-span-6",
	12: "lg:col-span-12 sm:col-span-6",
};

/**
 * The grid classes for a widget's declared width.
 *
 * A count arrives as a number, or as the STRING a JSON round trip can leave it
 * as — `"4"` is what a backend that built the payload by hand will often send,
 * and treating it as an unknown fraction would silently full-width the widget.
 * Anything outside 1..12, and any unrecognised name, falls back to full rather
 * than to no class at all: a widget with no span collapses to the grid's
 * implicit single column, which looks like a broken card rather than a wide one.
 */
function spanFor(width?: WidgetWidth): string {
	if (width == null) return SPANS.full;

	const columns = typeof width === "number" ? width : Number(width);
	if (Number.isInteger(columns) && columns >= 1 && columns <= 12) {
		return COLUMN_SPANS[columns];
	}

	return SPANS[width as string] ?? SPANS.full;
}

// ---------------------------------------------------------------------------
// Live refresh
// ---------------------------------------------------------------------------

const intervalMs = computed(() => {
	const seconds = Number(props.dashboard?.refreshInterval);
	// A floor of 5s, not because anyone would send 1 deliberately, but because a
	// misread unit (milliseconds in a seconds field) turns into a request storm
	// against the backend that is very hard to attribute from the server side.
	return Number.isFinite(seconds) && seconds > 0 ? Math.max(seconds, 5) * 1000 : 0;
});

let timer: ReturnType<typeof setInterval> | undefined;

const refresh = () => {
	void props.reload?.();
};

const onVisibility = () => {
	if (!document.hidden) refresh();
};

function stopPolling(): void {
	if (timer) clearInterval(timer);
	timer = undefined;
	if (typeof document !== "undefined") {
		document.removeEventListener("visibilitychange", onVisibility);
	}
}

function startPolling(): void {
	stopPolling();
	if (!intervalMs.value || !props.reload || typeof document === "undefined") return;

	timer = setInterval(() => {
		if (!document.hidden) refresh();
	}, intervalMs.value);
	document.addEventListener("visibilitychange", onVisibility);
}

onMounted(startPolling);
onBeforeUnmount(stopPolling);

// A navigation between two dashboards can change the interval (or turn polling
// off) without remounting this component, so the timer is rebuilt rather than
// left on the first descriptor's schedule.
watch(intervalMs, startPolling);
</script>

<template>
  <div
    v-if="dashboard"
    class="space-y-8">
    <header
      v-if="hasHeader"
      class="flex items-start gap-4">
      <img
        v-if="iconImage"
        :src="iconImage"
        alt=""
        class="h-12 w-12 shrink-0 rounded-xl object-cover">
      <span
        v-else-if="iconGlyph"
        class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10">
        <LucideIcon
          :name="iconGlyph"
          icon-classes="text-primary"
          class="h-6 w-6" />
      </span>

      <div class="min-w-0">
        <h1
          v-if="dashboard.title"
          class="ui-page-title">
          {{ dashboard.title }}
        </h1>
        <p
          v-if="dashboard.greeting"
          class="mt-2 text-gray-600 dark:text-gray-300">
          {{ dashboard.greeting }}
        </p>
        <p
          v-if="dashboard.description"
          class="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {{ dashboard.description }}
        </p>
      </div>

      <!-- Only shown when polling is actually wired up: a "live" badge over a
           figure that never updates is worse than no badge. -->
      <span
        v-if="intervalMs && reload"
        class="ms-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        <span class="relative flex h-2 w-2">
          <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        {{ tr("ui.live", "Live") }}
      </span>
    </header>

    <div
      v-if="stats.length"
      class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      <DashboardStatCard
        v-for="stat in stats"
        :key="stat.key"
        :stat="stat" />
    </div>

    <!-- 12 columns on desktop, 6 on tablet, 1 on mobile. The widget names a
         FRACTION and this decides the count, which is why a backend never has
         to know the breakpoints (§12.2). -->
    <div
      v-if="widgets.length"
      class="grid grid-cols-1 gap-6 sm:grid-cols-6 lg:grid-cols-12">
      <DashboardWidgetComponent
        v-for="(widget, index) in widgets"
        :key="`${widget.type}-${index}`"
        :widget="widget"
        :class="spanFor(widget.width)" />
    </div>

    <p
      v-if="!stats.length && !widgets.length"
      class="py-16 text-center text-sm text-gray-400 dark:text-gray-500">
      {{ tr("ui.no_data", "No data yet") }}
    </p>
  </div>
</template>
