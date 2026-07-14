<script setup lang="ts">
import DynamicCell from "../base/DynamicCell.vue";
import type { TableColumn } from "../../types/SearchableTable";

// One table row. The cell-level `display_type` dispatch (badges, links, booleans,
// actions, …) lives in DynamicCell, which cards and tree nodes render too — so a
// row, a card field and a tree node column always agree on how a value looks.
defineProps<{
	entity: Record<string, any>;
	tableColumns?: TableColumn[];
	/** Inline-edit endpoint from `table_data.editableUrl` (§3.5). */
	editUrl?: string | null;
}>();

defineEmits(["dynamicEmit"]);
</script>

<template>
  <tr
    :key="entity.id"
    class="ui-table-row">
    <td
      v-for="column in tableColumns"
      :key="column.search_key"
      class="table-cell">
      <DynamicCell
        :entity="entity"
        :column="column"
        :edit-url="editUrl"
        @dynamic-emit="$emit('dynamicEmit', $event)" />
    </td>
  </tr>
</template>
