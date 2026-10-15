<script setup lang="ts">
/**
 * A week grid of resources against days (NUXT_INTEGRATION.md §12.7).
 *
 * Hours run DOWN, days are columns. Each resource has a colour that ties its
 * availability rail, its event chips and its legend entry together. A day-count
 * toggle (1/3/5/7) trades columns for width, because seven columns of eight
 * characters is not a schedule anyone can read on a laptop.
 *
 * ── Overlaps cascade DOWN, they do not split sideways ───────────────────────
 * Two bookings at the same hour are stacked vertically, each keeping full column
 * width. Splitting a column in half is what a generic calendar does, and it is
 * the wrong trade here: at this width half a column fits about four characters,
 * so both entries become unreadable rather than one being pushed down where it
 * is still legible and still obviously at that hour.
 *
 * ── "Today" is resolved on mount, deliberately ──────────────────────────────
 * The server's date and the viewer's are not the same date for part of every
 * day. Highlighting a column during SSR therefore renders a different column
 * than the client would, which Vue reports as a hydration mismatch on a widget
 * that is otherwise perfectly fine. Empty until mounted means no column is
 * highlighted for one tick, which nobody notices.
 */
import { computed, onMounted, ref } from "vue";
import type {
	CalendarResource,
	DashboardCalendarWidget,
} from "../../types/DynamicDashboard";
import LucideIcon from "../base/LucideIcon.vue";
import { colorAt } from "../../utils/chartGeometry";
import { useDynamicUi } from "../../context";
import { intlLocale } from "../../utils/formatDate";

const props = defineProps<{ widget: DashboardCalendarWidget }>();

const { tr, navigate, config } = useDynamicUi();

const HOUR_PX = 56;
/** Nothing shorter than this: a 15-minute chip has no room for two lines. */
const MIN_BLOCK = 44;
const FALLBACK_COLOR = "#6b7280";

const hhmm = (time?: string) => (time || "").slice(0, 5);

const toMinutes = (time?: string) => {
	const [h, m] = hhmm(time).split(":").map(Number);
	return (h || 0) * 60 + (m || 0);
};

/** A hex at an alpha, for an event chip's wash. Invalid input degrades to grey. */
function tint(hex: string | undefined, alpha: number): string {
	const raw = (hex || FALLBACK_COLOR).replace("#", "");
	const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw;
	const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
	if ([r, g, b].some((n) => Number.isNaN(n))) return `rgba(107,114,128,${alpha})`;
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const resources = computed<CalendarResource[]>(() => props.widget.resources ?? []);
const windows = computed(() => props.widget.availability ?? []);
const events = computed(() => props.widget.events ?? []);

const indexOf = (id: CalendarResource["id"]) =>
	resources.value.findIndex((r) => String(r.id) === String(id));

const colorOf = (id: CalendarResource["id"]) => {
	const index = indexOf(id);
	return index < 0 ? FALLBACK_COLOR : colorAt(resources.value[index].color, index);
};

const nameOf = (id: CalendarResource["id"]) =>
	resources.value.find((r) => String(r.id) === String(id))?.name ?? "";

const today = ref("");
onMounted(() => {
	today.value = new Date().toISOString().slice(0, 10);
});

const allDays = computed(() =>
	(props.widget.days ?? []).map((date) => {
		// `T00:00:00` with no zone: an ISO date alone parses as UTC, which in a
		// negative-offset timezone renders the PREVIOUS day's name above every
		// column. Local midnight is what the backend meant.
		const d = new Date(`${date}T00:00:00`);
		return {
			date,
			dow: d.getDay(),
			dayLabel: d.toLocaleDateString(intlLocale(config.locale), { weekday: "short" }),
			dateLabel: d.toLocaleDateString(intlLocale(config.locale), {
				day: "numeric",
				month: "short",
			}),
			isToday: date === today.value,
		};
	}),
);

const COLUMN_OPTIONS = [1, 3, 5, 7];
const columnCount = ref(5);

/** The visible window of days, anchored on today and clamped to the range. */
const days = computed(() => {
	const all = allDays.value;
	if (!all.length) return [];
	const todayIndex = all.findIndex((d) => d.isToday);
	const maxStart = Math.max(0, all.length - columnCount.value);
	const start = Math.min(todayIndex < 0 ? 0 : todayIndex, maxStart);
	return all.slice(start, start + columnCount.value);
});

/**
 * The vertical time range, taken from the data but never narrower than 8–20.
 *
 * A fixed 00–24 wastes two thirds of the height on hours no clinic is open; a
 * range taken purely from the data jumps around between polls as bookings come
 * and go, which moves every chip on the screen. The floor is the compromise.
 */
const range = computed(() => {
	const starts = [
		...windows.value.map((w) => toMinutes(w.startTime)),
		...events.value.map((e) => toMinutes(e.startTime)),
	];
	const ends = [
		...windows.value.map((w) => toMinutes(w.endTime)),
		...events.value.map((e) =>
			e.endTime ? toMinutes(e.endTime) : toMinutes(e.startTime) + 30,
		),
	];
	const startH = Math.floor(Math.min(8 * 60, ...(starts.length ? starts : [8 * 60])) / 60);
	const endH = Math.ceil(Math.max(20 * 60, ...(ends.length ? ends : [20 * 60])) / 60);
	return { startMin: startH * 60, startH, endH };
});

const hours = computed(() => {
	const list: number[] = [];
	for (let h = range.value.startH; h <= range.value.endH; h++) list.push(h);
	return list;
});

const topFor = (minutes: number) => ((minutes - range.value.startMin) / 60) * HOUR_PX;

/** Width of the availability rail: one 5px lane per resource, capped at six. */
const railWidth = computed(() => Math.min(resources.value.length, 6) * 5 + 4);

const gridColumns = computed(
	() => `3rem repeat(${days.value.length || 1}, minmax(8rem, 1fr))`,
);

/** The availability bars for one weekday, one lane per resource. */
function bandsFor(dow: number) {
	return windows.value
		.filter((w) => Number(w.dayOfWeek) === dow)
		.map((w, i) => ({
			id: `${w.resourceId}-${w.startTime}-${i}`,
			color: colorOf(w.resourceId),
			lane: Math.max(indexOf(w.resourceId), 0),
			top: topFor(toMinutes(w.startTime)),
			height: Math.max(topFor(toMinutes(w.endTime)) - topFor(toMinutes(w.startTime)), 4),
			title: `${nameOf(w.resourceId)} · ${hhmm(w.startTime)}–${hhmm(w.endTime)}`,
		}));
}

/** Event chips per visible day, cascaded so overlaps stack instead of collide. */
const layout = computed(() => {
	const byDay: Record<string, Array<Record<string, any>>> = {};
	let tallest = (range.value.endH - range.value.startH) * HOUR_PX;

	for (const day of days.value) {
		const sorted = events.value
			.filter((e) => e.date === day.date)
			.map((e) => ({
				event: e,
				start: toMinutes(e.startTime),
				end: e.endTime ? toMinutes(e.endTime) : toMinutes(e.startTime) + 30,
			}))
			.sort((a, b) => a.start - b.start || a.end - b.end);

		let cursor = 0;
		byDay[day.date] = sorted.map(({ event, start, end }, i) => {
			const height = Math.max(topFor(end) - topFor(start), MIN_BLOCK);
			const top = Math.max(topFor(start), cursor);
			cursor = top + height + 2;
			return {
				key: `${day.date}-${i}-${event.startTime}`,
				color: event.color || colorOf(event.resourceId),
				title: event.title,
				description: event.description,
				link: event.link,
				time: event.endTime
					? `${hhmm(event.startTime)}–${hhmm(event.endTime)}`
					: hhmm(event.startTime),
				tooltip: `${hhmm(event.startTime)} · ${event.title}${event.description ? ` · ${event.description}` : ""}`,
				top,
				height,
			};
		});

		// The cascade can push the last chip past the nominal grid height; the
		// columns and the hour gutter all grow to the tallest day so they stay
		// aligned instead of one column scrolling inside another.
		if (cursor > tallest) tallest = cursor;
	}

	return { byDay, height: tallest };
});

const isEmpty = computed(() => !resources.value.length || !days.value.length);

function open(link?: string): void {
	if (link) navigate(link);
}
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
      <!-- Legend: colour → resource -->
      <div
        v-if="resources.length"
        class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span
          v-for="(resource, i) in resources"
          :key="resource.id"
          class="inline-flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300"
          :title="resource.hint || resource.name">
          <span
            class="h-3 w-3 shrink-0 rounded-full"
            :style="{ backgroundColor: colorAt(resource.color, i) }" />
          {{ resource.name }}
        </span>
      </div>

      <div class="inline-flex shrink-0 rounded-lg border border-gray-200 p-0.5 dark:border-white/10">
        <button
          v-for="n in COLUMN_OPTIONS"
          :key="n"
          type="button"
          class="rounded-md px-2.5 py-1 text-xs font-semibold transition-colors"
          :class="columnCount === n
            ? 'bg-primary text-white'
            : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
          @click="columnCount = n">
          {{ n }}
        </button>
      </div>
    </div>

    <div
      v-if="isEmpty"
      class="flex flex-col items-center justify-center gap-2 py-12 text-gray-400 dark:text-gray-500">
      <LucideIcon
        name="CalendarDays"
        class="h-8 w-8 opacity-60" />
      <p class="text-sm">
        {{ tr("ui.no_schedule", "Nothing scheduled") }}
      </p>
    </div>

    <div
      v-else
      class="max-h-[34rem] overflow-auto">
      <div :class="columnCount <= 3 ? '' : 'min-w-[44rem]'">
        <!-- Day headers. Sticky, so the scroll above keeps them in view. -->
        <div
          class="sticky top-0 z-10 grid bg-white dark:bg-gray-900"
          :style="{ gridTemplateColumns: gridColumns }">
          <div />
          <div
            v-for="day in days"
            :key="day.date"
            class="px-1 pb-2 text-center"
            :class="day.isToday ? 'rounded-t-lg bg-primary/10' : ''">
            <p class="text-sm font-semibold uppercase text-gray-700 dark:text-gray-200">
              {{ day.dayLabel }}
            </p>
            <p class="text-xs text-gray-400">
              {{ day.dateLabel }}
            </p>
          </div>
        </div>

        <div
          class="grid"
          :style="{ gridTemplateColumns: gridColumns }">
          <!-- Hour gutter -->
          <div
            class="relative"
            :style="{ height: `${layout.height}px` }">
            <div
              v-for="h in hours"
              :key="h"
              class="absolute inset-x-0 -translate-y-1/2 pe-2 text-end text-xs text-gray-400"
              :style="{ top: `${topFor(h * 60)}px` }">
              {{ String(h).padStart(2, "0") }}:00
            </div>
          </div>

          <div
            v-for="day in days"
            :key="day.date"
            class="relative border-s border-gray-100 dark:border-white/5"
            :class="day.isToday ? 'bg-primary/5' : ''"
            :style="{ height: `${layout.height}px` }">
            <div
              v-for="h in hours"
              :key="h"
              class="absolute inset-x-0 border-t border-gray-100 dark:border-white/5"
              :style="{ top: `${topFor(h * 60)}px` }" />

            <!-- Availability rail -->
            <div
              v-for="band in bandsFor(day.dow)"
              :key="band.id"
              class="absolute rounded-sm opacity-80"
              :title="band.title"
              :style="{
                top: `${band.top}px`,
                height: `${band.height}px`,
                insetInlineStart: `${band.lane * 5}px`,
                width: '4px',
                backgroundColor: band.color,
              }" />

            <!-- Event chips -->
            <div
              class="absolute inset-y-0"
              :style="{ insetInlineStart: `${railWidth}px`, insetInlineEnd: '4px' }">
              <component
                :is="chip.link ? 'button' : 'div'"
                v-for="chip in layout.byDay[day.date]"
                :key="chip.key"
                :type="chip.link ? 'button' : undefined"
                class="absolute inset-x-0 flex flex-col overflow-hidden rounded-md border-s-2 px-2 py-1 text-start leading-snug transition"
                :class="chip.link
                  ? 'cursor-pointer hover:z-10 hover:shadow-md hover:brightness-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
                  : ''"
                :title="chip.tooltip"
                :style="{
                  top: `${chip.top}px`,
                  height: `${chip.height}px`,
                  backgroundColor: tint(chip.color, 0.16),
                  borderColor: chip.color,
                }"
                @click="open(chip.link)">
                <span class="truncate text-xs font-semibold text-gray-800 dark:text-gray-100">{{ chip.title }}</span>
                <span class="truncate text-[11px] text-gray-500 dark:text-gray-300">{{ chip.time }}</span>
                <span
                  v-if="chip.description && chip.height > 58"
                  class="truncate text-[11px] text-gray-400 dark:text-gray-400">{{ chip.description }}</span>
              </component>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
