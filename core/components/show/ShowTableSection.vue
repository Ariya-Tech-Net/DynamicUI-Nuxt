<script setup lang="ts">
import { inject } from "vue";
import type {
	ShowAction,
	ShowColumn,
	ShowField as ShowFieldType,
	ShowTableSection,
} from "../../types/DynamicShow";
import type { ColumnAction } from "../../types/SearchableTable";
import ShowField from "./ShowField.vue";
import ShowActionButton from "./ShowActionButton.vue";
import LucideIcon from "../base/LucideIcon.vue";
import { getActions } from "../../utils/columnCell";
import { SHOW_ACTION } from "../../composables/useDynamicShow";

defineProps<{ section: ShowTableSection }>();

// A column with `emitName` makes its cell interactive: tapping emits the event
// with the row's raw value for that column key (§6.2), plus the whole row so the
// host can act on it (e.g. open a per-product form). Bubbles to the host.
const emit = defineEmits<{ cellEmit: [name: string, value: unknown, row: Record<string, unknown>] }>();

// The show page's shared action handler (provided by DynamicShowComponent). It
// already knows the delete flow — `deleteButtonClicked` opens the confirm modal and
// refreshes the page — so an actions cell routes straight through it instead of
// re-implementing any of that here.
const runAction = inject(SHOW_ACTION, () => {});

// An actions column: either declared as `type: "actions"`, OR a column whose cell
// value is action-shaped. The second half self-heals an older payload that put a
// ColumnAction[] in a plain text column (which used to render as raw JSON) — the
// same "never stringify a structure" rule DynamicCell follows.
const looksLikeActions = (value: unknown): boolean => {
	const list = getActions(value as any);
	return (
		list.length > 0 &&
		list.every((a) => a && typeof a === "object" && (a.link != null || a.emitName != null))
	);
};
const isActionsCell = (col: ShowColumn, row: Record<string, unknown>): boolean =>
	col.type === "actions" || (col.type === "text" && looksLikeActions(row[col.key]));

// A ColumnAction ({link, emitName, iconName, label, tailwindClasses}) is shape-
// compatible with the ShowAction the handler reads (emitName / link), so it can be
// passed straight through.
const cellActions = (col: ShowColumn, row: Record<string, unknown>): ColumnAction[] =>
	getActions(row[col.key] as any);
const trigger = (action: ColumnAction) => runAction(action as unknown as ShowAction);

// Turn a (column, row) pair into a bare ShowField so the cell reuses every
// ShowField renderer. Badge colours come from the column's badge_colors map; a
// `link` column resolves its ":id" URL template against the row's `id`; a `money`
// column carries its currency; a `rating` column its star count.
// A row may carry its own background colour from the server under the reserved
// `_row_color` key (a hex string). When absent — or not a valid hex — the row keeps
// the default surface and hover. The value is VALIDATED, never interpolated raw, so a
// stray server value can't inject arbitrary CSS into the style attribute.
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const rowStyle = (row: Record<string, unknown>): Record<string, string> | undefined => {
	const color = row._row_color;
	return typeof color === "string" && HEX_COLOR.test(color)
		? { backgroundColor: color }
		: undefined;
};

const cellField = (col: ShowColumn, row: Record<string, unknown>): ShowFieldType => ({
	label: col.label,
	value: row[col.key],
	type: col.type,
	max: col.type === "rating" ? (col.max ?? 5) : undefined,
	currency: col.type === "money" ? col.currency : undefined,
	badge: col.type === "badge" ? col.badge_colors?.[String(row[col.key])] : undefined,
	href:
		col.type === "link" && col.link && row.id != null
			? col.link.replace(":id", String(row.id))
			: undefined,
});
</script>

<template>
  <section class="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-white/10 dark:bg-gray-900/40">
    <header
      v-if="section.title || section.actions?.length"
      class="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:px-5 dark:border-white/10">
      <div class="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
        <LucideIcon
          v-if="section.icon"
          :name="section.icon"
          class="h-4 w-4" />
        <span>{{ section.title }}</span>
      </div>
      <div
        v-if="section.actions?.length"
        class="flex flex-wrap gap-1.5">
        <ShowActionButton
          v-for="(a, ai) in section.actions"
          :key="ai"
          :action="a" />
      </div>
    </header>

    <p
      v-if="!section.rows || !section.rows.length"
      class="py-8 text-center text-sm text-gray-400">
      {{ section.emptyText ?? "No items" }}
    </p>

    <div
      v-else
      class="overflow-x-auto">
      <table class="min-w-full divide-y divide-gray-100 dark:divide-white/10">
        <thead class="bg-gray-50/70 dark:bg-white/5">
          <tr>
            <th
              v-for="col in section.columns"
              :key="col.key"
              class="px-4 py-3 text-start text-xs font-semibold uppercase tracking-wide text-gray-500 sm:px-5 dark:text-gray-400">
              {{ col.label }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 dark:divide-white/10">
          <tr
            v-for="(row, ri) in section.rows"
            :key="ri"
            :style="rowStyle(row)"
            class="hover:bg-gray-50/60 dark:hover:bg-white/5">
            <td
              v-for="col in section.columns"
              :key="col.key"
              class="px-4 py-3 text-sm text-gray-700 sm:px-5 dark:text-gray-200">
              <!-- actions cell: the row's ColumnAction[] as buttons (delete is handled
                   by the shared SHOW_ACTION flow — confirm modal + refresh). -->
              <div
                v-if="isActionsCell(col, row)"
                class="flex items-center gap-2">
                <button
                  v-for="(a, ai) in cellActions(col, row)"
                  :key="ai"
                  type="button"
                  class="inline-flex cursor-pointer items-center gap-1 font-medium transition hover:opacity-80"
                  :class="a.tailwindClasses"
                  @click="trigger(a)">
                  <LucideIcon
                    v-if="a.iconName"
                    :name="a.iconName"
                    :icon-classes="a.tailwindClasses" />
                  <span v-if="a.label">{{ a.label }}</span>
                </button>
              </div>
              <button
                v-else-if="col.emitName"
                type="button"
                class="cursor-pointer font-medium text-primary transition hover:underline"
                @click="emit('cellEmit', col.emitName, row[col.key], row)">
                <ShowField
                  :field="cellField(col, row)"
                  bare />
              </button>
              <ShowField
                v-else
                :field="cellField(col, row)"
                bare />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
