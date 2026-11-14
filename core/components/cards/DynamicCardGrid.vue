<script setup lang="ts">
import { computed, ref } from "vue";
import { InboxIcon, LoaderIcon } from "lucide-vue-next";
import BasePaginator from "../table/BasePaginator.vue";
import TableFilterModal from "../table/TableFilterModal.vue";
import DynamicDeleteModal from "../table/DynamicDeleteModal.vue";
import DynamicCard from "./DynamicCard.vue";
import type { ColumnAction, ITableColumns } from "../../types/SearchableTable";
import { ROW_ACTION_DONE } from "../../types/SearchableTable";
import type { TableData } from "../../composables/useTableData";
import { useDynamicUi } from "../../context";

// The cards view. Deliberately prop-for-prop identical to BaseTable — same
// `tableColumns`, same `tableData`, same `tableContent`, same emits — so a page
// switches between them by swapping the tag, with no other change and no second
// backend endpoint. It reads the SAME `table_data`; the columns just land in card
// slots instead of cells (NUXT_INTEGRATION.md §3.4).
//
// Filtering, sorting, pagination, export and row actions therefore all keep
// working exactly as they do for a table: they live in the shared `tableData`
// object, not in the view.
interface Props {
	tableColumns?: ITableColumns;
	tableData: TableData | null | undefined;
	tableContent?: Record<string, any>;
	loading?: boolean;
	emptyMessage?: string;
	isFilterModalOpen: boolean;
	/** Tailwind grid classes — override to change the card density. */
	gridClass?: string;
}

const props = withDefaults(defineProps<Props>(), {
	gridClass: "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
});

const emits = defineEmits<{
	(e: "closeFilterModal"): void;
	(e: "dynamicEmit", eventName: any): void;
}>();

const { tr: t } = useDynamicUi();

const localTableData = ref(props.tableData as TableData);
const cardSlots = computed(() => props.tableColumns?.getCardSlots() ?? { body: [], footer: [] });

const isDeleteModalOpen = ref(false);
const deleteLink = ref("");

// `deleteButtonClicked` is the well-known action the library handles itself
// (same contract as BaseTable); everything else is the host's to interpret.
const handleEmits = (event: ColumnAction) => {
	if (event.emitName == "deleteButtonClicked") {
		deleteLink.value = event.link;
		isDeleteModalOpen.value = true;
		return;
	}
	// A card's `method` action finished (§3.3.4): re-run the current query.
	if (event.emitName == ROW_ACTION_DONE) {
		refetch();
		return;
	}
	emits("dynamicEmit", event);
};

// Refresh after a delete by handing the host's deep watcher a fresh array
// reference — same trick BaseTable uses, so no host wiring changes.
function onDeleted() {
	isDeleteModalOpen.value = false;
	refetch();
}

function refetch() {
	const filters = localTableData.value?.filters;
	if (filters) {
		filters.tableFilters = [...filters.tableFilters];
	}
}
</script>

<template>
  <div>
    <div
      v-if="loading"
      class="flex flex-col items-center justify-center gap-3 py-16 text-gray-400">
      <LoaderIcon class="h-9 w-9 animate-spin text-primary" />
      <span class="text-sm">{{ t("ui.loading", "Loading…") }}</span>
    </div>

    <div
      v-else-if="!tableData?.totalItems"
      class="flex flex-col items-center justify-center gap-2 py-16 text-gray-400 dark:text-gray-500">
      <InboxIcon class="h-10 w-10 opacity-60" />
      <span class="text-sm">{{ emptyMessage ?? t("ui.no_data", "No data available") }}</span>
    </div>

    <div
      v-else-if="tableContent"
      :class="gridClass">
      <DynamicCard
        v-for="entity in tableContent"
        :key="entity.id"
        :entity="entity"
        :card-slots="cardSlots"
        @dynamic-emit="handleEmits" />
    </div>

    <slot
      v-else
      name="cards" />

    <BasePaginator
      :total-items="localTableData.totalItems"
      :current-page="localTableData.filters.current_page"
      :items-per-page="localTableData.filters.per_page"
      :show-all-limit="tableColumns?.showAllLimit ?? null"
      @update:current-page="(p) => (localTableData.filters.current_page = p)"
      @update:items-per-page="(n) => (localTableData.filters.per_page = n)" />

    <TableFilterModal
      v-if="isFilterModalOpen"
      :is-open="isFilterModalOpen"
      :title="t('ui.filter')"
      :table-columns="tableColumns"
      :current-filters="localTableData.filters.tableFilters"
      @close="emits('closeFilterModal')"
      @update-filters="localTableData.filters.tableFilters = $event" />

    <DynamicDeleteModal
      v-if="isDeleteModalOpen"
      :is-open="isDeleteModalOpen"
      :delete-link="deleteLink"
      @deleted="onDeleted"
      @close="isDeleteModalOpen = false" />
  </div>
</template>
