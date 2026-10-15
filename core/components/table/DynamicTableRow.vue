<script setup lang="ts">
import { computed } from "vue";
import DynamicCell from "../base/DynamicCell.vue";
import type { TableColumn } from "../../types/SearchableTable";

// One table row. The cell-level `display_type` dispatch (badges, links, booleans,
// actions, …) lives in DynamicCell, which cards and tree nodes render too — so a
// row, a card field and a tree node column always agree on how a value looks.
const props = defineProps<{
	entity: Record<string, any>;
	tableColumns?: TableColumn[];
	/** Inline-edit endpoint from `table_data.editableUrl` (§3.5). */
	editUrl?: string | null;
}>();

defineEmits(["dynamicEmit"]);

// A row may carry its own background colour from the server under the reserved
// `_row_color` key (a hex string) — null/absent keeps the default `.ui-table-row`
// surface. VALIDATED, never interpolated raw, so a stray value can't inject CSS.
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const rowStyle = computed<Record<string, string> | undefined>(() => {
	const color = props.entity?._row_color;
	return typeof color === "string" && HEX_COLOR.test(color)
		? { backgroundColor: color }
		: undefined;
});
</script>

<template>
  <tr
    :key="entity.id"
    :style="rowStyle"
    class="ui-table-row">
    <td
      v-for="column in tableColumns"
      :key="column.search_key"
      class="table-cell"
      :class="column.display_type === 'number' ? 'text-end' : ''"
      :data-label="column.display_name">
      <DynamicCell
        :entity="entity"
        :column="column"
        :edit-url="editUrl"
        @dynamic-emit="$emit('dynamicEmit', $event)" />
    </td>
  </tr>
</template>
