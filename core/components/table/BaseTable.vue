<script setup lang="ts">
import { ref, watch } from "vue";
import BasePaginator from "./BasePaginator.vue";
import {ArrowDownNarrowWideIcon, ArrowDownUpIcon, ArrowUpNarrowWideIcon, DownloadIcon, InboxIcon, LoaderIcon} from "lucide-vue-next";
import type {ITableColumns} from "../../types/SearchableTable";
import TableFilterModal from './TableFilterModal.vue'
import {useTableData, type TableData} from '../../composables/useTableData'
import {useTableExport} from '../../composables/useTableExport'
import { useDynamicUi } from '../../context'
import DynamicTableRow from './DynamicTableRow.vue'
import DynamicDeleteModal from './DynamicDeleteModal.vue'
import type {ColumnAction, TableColumn} from "../../types/SearchableTable";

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
	emits('dynamicEmit',event)
}

// Refresh the table after a successful delete. Every host store refetches on a
// deep `watch(() => tableData, …)`, so nudging a nested filter (a fresh
// tableFilters reference) re-runs the current query without touching any page.
function onDeleted()
{
	isDeleteModalOpen.value = false
	const filters = localTableData.value?.filters
	if (filters) filters.tableFilters = [...filters.tableFilters]
}

</script>

<template>
  <div class="ui-table-shell overflow-x-auto">
    <div class="rounded">
      <div class="max-h-[90vh] overflow-y-auto">
        <table class="min-w-full divide-y divide-gray-100 dark:divide-white/10">
          <thead class="sticky top-0 z-10 bg-gray-50/95 backdrop-blur supports-[backdrop-filter]:bg-gray-50/80 dark:bg-gray-800/95 dark:supports-[backdrop-filter]:bg-gray-800/80">
            <tr>
              <th
                v-for="column in tableColumns?.getHeaderColumns() ?? []"
                :key="`col-${column.search_key}`"
                colspan="1"
                class="table-header">
                <div class="flex items-center gap-1.5">
                  <p>{{ column.display_name }}</p>
                  <button
                    v-if="column.sortable"
                    type="button"
                    class="inline-flex items-center justify-center rounded p-0.5 text-primary/60 transition-colors hover:bg-primary/10 hover:text-primary">
                    <arrow-down-narrow-wide-icon
                      v-if="localTableData.filters.sort_column == column.search_key && localTableData.filters.sort_direction == 'desc'"
                      class="h-4 w-4 text-primary"
                      @click="localTableData.filters.sort_column = column.search_key;localTableData.filters.sort_direction = 'asc';" />
                    <arrow-up-narrow-wide-icon
                      v-else-if="localTableData.filters.sort_column == column.search_key && localTableData.filters.sort_direction == 'asc'"
                      class="h-4 w-4 text-primary"
                      @click="localTableData.filters.sort_column = column.search_key;localTableData.filters.sort_direction = 'desc';" />
                    <arrow-down-up-icon
                      v-else
                      class="h-4 w-4"
                      @click="localTableData.filters.sort_column = column.search_key;localTableData.filters.sort_direction = 'desc';" />
                  </button>
                </div>
              </th>
            </tr>
          </thead>
          <!-- Table Body -->
          <tbody
            class="divide-y divide-gray-100 dark:divide-white/10">
            <tr v-if="loading">
              <td
                class="px-6 py-12"
                :colspan="tableColumns?.getHeaderColumns().length">
                <div class="flex flex-col items-center justify-center gap-3 text-gray-400">
                  <LoaderIcon class="h-9 w-9 animate-spin text-primary" />
                  <span class="text-sm">{{ t("ui.loading", "Loading…") }}</span>
                </div>
              </td>
            </tr>
            <tr
              v-else-if="!tableData?.totalItems"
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
    </div>

    <BasePaginator
      :total-items="localTableData.totalItems"
      :current-page="localTableData.filters.current_page"
      :items-per-page="localTableData.filters.per_page"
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
