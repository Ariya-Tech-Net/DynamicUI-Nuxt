<script setup lang="ts">
import type {
	ShowColumn,
	ShowField as ShowFieldType,
	ShowTableSection,
} from "../../types/DynamicShow";
import ShowField from "./ShowField.vue";
import ShowActionButton from "./ShowActionButton.vue";
import LucideIcon from "../base/LucideIcon.vue";

defineProps<{ section: ShowTableSection }>();

// A column with `emitName` makes its cell interactive: tapping emits the event
// with the row's raw value for that column key (§6.2), plus the whole row so the
// host can act on it (e.g. open a per-product form). Bubbles to the host.
const emit = defineEmits<{ cellEmit: [name: string, value: unknown, row: Record<string, unknown>] }>();

// Turn a (column, row) pair into a bare ShowField so the cell reuses every
// ShowField renderer. Badge colours come from the column's badge_colors map; a
// `link` column resolves its ":id" URL template against the row's `id`; a `money`
// column carries its currency.
const cellField = (col: ShowColumn, row: Record<string, unknown>): ShowFieldType => ({
	label: col.label,
	value: row[col.key],
	type: col.type,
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
      class="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-white/10">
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
              class="px-5 py-3 text-start text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              {{ col.label }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 dark:divide-white/10">
          <tr
            v-for="(row, ri) in section.rows"
            :key="ri"
            class="hover:bg-gray-50/60 dark:hover:bg-white/5">
            <td
              v-for="col in section.columns"
              :key="col.key"
              class="px-5 py-3 text-sm text-gray-700 dark:text-gray-200">
              <button
                v-if="col.emitName"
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
