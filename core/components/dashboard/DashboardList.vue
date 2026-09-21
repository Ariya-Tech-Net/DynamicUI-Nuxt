<script setup lang="ts">
/**
 * A ranked list with a bar per row — the leaderboard widget
 * (NUXT_INTEGRATION.md §12.4).
 *
 * Bars are measured against the LARGEST value by default, which makes the list
 * about relative standing. A `max` switches that to a fixed ceiling, which makes
 * it about progress toward a target. Both look the same and mean different
 * things, so the widget says which rather than guessing from the data.
 */
import { computed } from "vue";
import type { DashboardListWidget } from "../../types/DynamicDashboard";
import LucideIcon from "../base/LucideIcon.vue";
import { colorAt, formatValue } from "../../utils/chartGeometry";
import { iconImageSrc } from "../../utils/iconSource";
import { useDynamicUi } from "../../context";

const props = defineProps<{ widget: DashboardListWidget }>();

const { tr, navigate, config } = useDynamicUi();

const items = computed(() => props.widget.items ?? []);

const ceiling = computed(() => {
	const fixed = Number(props.widget.max);
	if (Number.isFinite(fixed) && fixed > 0) return fixed;
	// `|| 1` guards an all-zero list: every bar would be 0/0 wide, which is NaN%
	// and renders as a full-width bar in every browser.
	return Math.max(...items.value.map((i) => Number(i.value) || 0), 1);
});

const rows = computed(() =>
	items.value.map((item, index) => ({
		...item,
		index,
		accent: colorAt(item.color, index),
		avatar: iconImageSrc(item.icon),
		width: `${Math.min((Number(item.value) || 0) / ceiling.value, 1) * 100}%`,
		display: item.display ?? formatValue(item.value, { locale: config.locale }),
	})),
);

function open(link?: string): void {
	if (link) navigate(link);
}
</script>

<template>
  <p
    v-if="!rows.length"
    class="py-8 text-center text-sm text-gray-400 dark:text-gray-500">
    {{ tr("ui.no_data", "No data yet") }}
  </p>

  <ul
    v-else
    class="space-y-4">
    <li
      v-for="row in rows"
      :key="`${row.index}-${row.label}`"
      class="flex items-center gap-3"
      :class="row.link ? 'cursor-pointer rounded-lg transition-colors hover:bg-gray-50 dark:hover:bg-white/5' : ''"
      @click="open(row.link)">
      <!-- An image icon is an avatar; a Lucide name is a glyph; neither is the
           initial, which is the fallback that always works. Same three-way split
           the show header makes, via the one `iconImageSrc` rule. -->
      <img
        v-if="row.avatar"
        :src="row.avatar"
        :alt="row.label"
        class="h-8 w-8 shrink-0 rounded-full object-cover">
      <span
        v-else
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
        :style="{ backgroundColor: row.accent }">
        <LucideIcon
          v-if="row.icon"
          :name="row.icon"
          icon-classes="text-white"
          class="h-4 w-4" />
        <template v-else>{{ row.label.charAt(0) }}</template>
      </span>

      <div class="min-w-0 flex-1">
        <div class="flex items-baseline justify-between gap-2">
          <span class="truncate text-sm font-medium text-gray-800 dark:text-gray-200">{{ row.label }}</span>
          <span class="shrink-0 text-xs font-semibold text-gray-500 dark:text-gray-400">{{ row.display }}</span>
        </div>
        <p
          v-if="row.description"
          class="truncate text-xs text-gray-400 dark:text-gray-500">
          {{ row.description }}
        </p>
        <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
          <div
            class="h-full rounded-full transition-all duration-500 ease-out"
            :style="{ width: row.width, backgroundColor: row.accent }" />
        </div>
      </div>
    </li>
  </ul>
</template>
