<script setup lang="ts">
import { computed, ref, watch } from "vue";
import BasePaginator from "./BasePaginator.vue";
import {ArrowDownNarrowWideIcon, ArrowDownUpIcon, ArrowUpNarrowWideIcon, DownloadIcon, InboxIcon} from "lucide-vue-next";
import type {ITableColumns} from "../../types/SearchableTable";
import TableFilterModal from './TableFilterModal.vue'
import {useTableData, type TableData} from '../../composables/useTableData'
import {useTableExport} from '../../composables/useTableExport'
import {useTableDensity} from '../../composables/useTableDensity'
import { useDynamicUi } from '../../context'
import DynamicTableRow from './DynamicTableRow.vue'
import DynamicDeleteModal from './DynamicDeleteModal.vue'
import type {ColumnAction, TableColumn} from "../../types/SearchableTable";
import { ROW_ACTION_DONE } from "../../types/SearchableTable";

const { tr: t } = useDynamicUi()

interface Props {
	tableColumns?: ITableColumns;
	tableData: TableData | null | undefined;
	tableContent?: Record<string, any>;
	loading?: boolean;
	emptyMessage?: string;
	isFilterModalOpen: boolean
}

const props = defineProps<Props>();

// `tableData` is declared nullable, so this component has to survive being handed
// nothing: the sort handlers, the paginator and the filter modal all read through
// here, and an undefined would throw during render rather than degrade. An empty
// TableData renders an empty table, which is the honest answer while a host's store
// is still seeding its own.
const localTableData = ref<TableData>(props.tableData ?? useTableData({}));

// ...and the prop can arrive AFTER mount — a store that seeds its table state from
// an async schema hands over a fresh object once it lands. Captured once (as this
// was), the table would keep rendering the placeholder above forever: no rows, no
// paging, sort clicks writing to an object nobody reads.
watch(
	() => props.tableData,
	(next) => {
		if (next) localTableData.value = next;
	},
);

const emits = defineEmits<{
	(e: "updateSortColumn", sortColumn: string, sortDirection: "asc" | "desc"): void;
	(e: "closeFilterModal"): void;
	(e: "dynamicEmit", eventName: any): void;
	(e: "updateFilters", filters: { column: '', method: '', value: '' }[]): void;
	(e: "export"): void;
}>();

const isDeleteModalOpen = ref(false);
const deleteLink = ref('')

// Export to Excel — shown when `table_data.enableExport` is true (NUXT_INTEGRATION.md §3).

const handleEmits = (event:ColumnAction) =>{

	if (event.emitName == 'deleteButtonClicked'){
		deleteLink.value = event.link;
		isDeleteModalOpen.value = true;
		return
	}
	// A row's `method` action finished (§3.3.4): re-run the current query.
	if (event.emitName == ROW_ACTION_DONE){
		refetch()
		return
	}
	emits('dynamicEmit',event)
}

// Loading, two ways (§3, BaseTable):
//   - nothing on screen yet  → skeleton rows shaped like the columns;
//   - rows already on screen → they stay, dimmed, under a thin progress bar.
// It used to add a "Loading…" row ABOVE the old rows, which pushed the whole table
// down mid-click and then snapped it back — the row you aimed at moved.
const { density } = useTableDensity()
const hasRows = computed(() => Object.keys(props.tableContent ?? {}).length > 0)
const SKELETON_ROWS = 6
// Varied bar widths, so the skeleton reads as text rather than a grid of bricks.
const skeletonWidth = (row: number, col: number) => `${45 + ((row * 7 + col * 13) % 45)}%`

// Header sort cycle: unsorted → desc → asc → desc … The whole label is the button
// now; the click used to sit on the 16px ICON alone, so a click on the column name —
// what everyone actually aims at — did nothing.
function toggleSort(column: TableColumn)
{
	const filters = localTableData.value.filters
	const active = filters.sort_column == column.search_key
	filters.sort_column = column.search_key
	filters.sort_direction = active && filters.sort_direction == 'desc' ? 'asc' : 'desc'
}

/** `aria-sort` for a header, so a screen reader announces the current order. */
function ariaSort(column: TableColumn): 'ascending' | 'descending' | undefined
{
	const filters = localTableData.value.filters
	if (!column.sortable || filters.sort_column != column.search_key) return undefined
	return filters.sort_direction == 'asc' ? 'ascending' : 'descending'
}

// Refresh the table after a successful delete. Every host store refetches on a
// deep `watch(() => tableData, …)`, so nudging a nested filter (a fresh
// tableFilters reference) re-runs the current query without touching any page.
function onDeleted()
{
	isDeleteModalOpen.value = false
	refetch()
}

function refetch()
{
	const filters = localTableData.value?.filters
	if (filters) filters.tableFilters = [...filters.tableFilters]
}

</script>

<template>
  <!-- The shell clips; the INNER box scrolls, on both axes. The paginator sits
       outside it on purpose: it used to live inside the horizontal scroller, so on a
       wide table it slid off-screen with the columns and the page controls were
       only reachable by scrolling the table sideways. -->
  <div
    class="ui-table-shell relative"
    :class="density === 'compact' ? 'ui-table--compact' : ''">
    <!-- Re-load indicator: a thin bar along the top edge, over the dimmed rows. -->
    <div
      v-if="loading && hasRows"
      class="dui-table-progress"
      role="progressbar"
      :aria-label="t('ui.loading', 'Loading…')" />
    <div class="max-h-[90vh] overflow-auto">
      <!-- `ui-table--stack`: below md each row becomes a card (main.css), so a phone
           gets readable records instead of a table it has to scroll sideways. -->
      <table
        class="ui-table--stack min-w-full"
        :aria-busy="loading ? 'true' : undefined">
        <!-- One themed header ROW (`ui-table-head`), not a background per `th` — a
             gradient per cell restarted at every column and the header read as
             stripes. Sticky, so it needs an opaque surface: the themes give it one. -->
        <thead class="ui-table-head sticky top-0 z-10">
          <tr>
            <th
              v-for="column in tableColumns?.getHeaderColumns() ?? []"
              :key="`col-${column.search_key}`"
              colspan="1"
              scope="col"
              :aria-sort="ariaSort(column)"
              class="table-header"
              :class="column.display_type === 'number' ? 'text-end' : ''">
              <button
                v-if="column.sortable"
                type="button"
                class="group -mx-1 inline-flex items-center gap-1.5 rounded px-1 transition-colors hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:hover:text-primary-light"
                :class="localTableData.filters.sort_column == column.search_key ? 'text-primary dark:text-primary-light' : ''"
                @click="toggleSort(column)">
                <span>{{ column.display_name }}</span>
                <arrow-down-narrow-wide-icon
                  v-if="localTableData.filters.sort_column == column.search_key && localTableData.filters.sort_direction == 'desc'"
                  class="h-3.5 w-3.5 shrink-0" />
                <arrow-up-narrow-wide-icon
                  v-else-if="localTableData.filters.sort_column == column.search_key && localTableData.filters.sort_direction == 'asc'"
                  class="h-3.5 w-3.5 shrink-0" />
                <arrow-down-up-icon
                  v-else
                  class="h-3.5 w-3.5 shrink-0 opacity-40 transition-opacity group-hover:opacity-90" />
              </button>
              <span v-else>{{ column.display_name }}</span>
            </th>
          </tr>
        </thead>
        <!-- Table Body -->
        <tbody
          class="ui-table-body transition-opacity duration-200"
          :class="loading && hasRows ? 'pointer-events-none opacity-50' : ''">
          <template v-if="loading && !hasRows">
            <tr
              v-for="r in SKELETON_ROWS"
              :key="`sk${r}`"
              aria-hidden="true">
              <td
                v-for="(column, c) in tableColumns?.getHeaderColumns() ?? []"
                :key="`sk${r}-${column.search_key}`"
                class="table-cell">
                <div
                  class="h-3 animate-pulse rounded-full bg-gray-200/80 dark:bg-white/10"
                  :style="{ width: skeletonWidth(r, c) }" />
              </td>
            </tr>
          </template>
          <tr
            v-else-if="!loading && !tableData?.totalItems"
            class="text-center">
            <td
              class="px-6 py-12"
              :colspan="tableColumns?.getHeaderColumns().length">
              <div class="flex flex-col items-center justify-center gap-2 text-gray-400 dark:text-gray-500">
                <InboxIcon class="h-10 w-10 opacity-60" />
                <span class="text-sm">{{ emptyMessage ?? t("ui.no_data", "No data available") }}</span>
              </div>
            </td>
          </tr>
          <template v-if="tableContent">
            <DynamicTableRow
              v-for="entity in tableContent"
              :key="entity.id"
              :entity="entity"
              :table-columns="tableColumns.getHeaderColumns()"
              :edit-url="tableColumns?.editable ? tableColumns?.editableUrl : null"
              @dynamic-emit="handleEmits" />
          </template>
          <slot
            v-else
            name="rows" />
        </tbody>
      </table>
    </div>

    <BasePaginator
      :total-items="localTableData.totalItems"
      :current-page="localTableData.filters.current_page"
      :items-per-page="localTableData.filters.per_page"
      :show-all-limit="tableColumns?.showAllLimit ?? null"
      :pending="loading && !hasRows"
      show-density
      @update:current-page="(p) => localTableData.filters.current_page = p"
      @update:items-per-page="(n) => (localTableData.filters.per_page = n)" />

    <TableFilterModal
      v-if="isFilterModalOpen"
      :is-open="isFilterModalOpen"
      :title="t('ui.filter')"
      :table-columns="tableColumns"
      :current-filters="localTableData.filters.tableFilters"
      @close="$emit('closeFilterModal')"
      @update-filters="localTableData.filters.tableFilters = $event" />
      
    <DynamicDeleteModal
      v-if="isDeleteModalOpen"
      :is-open="isDeleteModalOpen"
      :delete-link="deleteLink"
      @deleted="onDeleted"
      @close="isDeleteModalOpen = false" />
  </div>
</template>
