<script setup lang="ts">
import { computed, inject } from "vue";
import { ChevronRightIcon, GripVerticalIcon } from "lucide-vue-next";
import DynamicCell from "../base/DynamicCell.vue";
// The TYPE is aliased: this SFC refers to ITSELF as <TreeNode> in the template
// (Vue resolves a self-recursive component by filename), so a same-named import in
// scope is asking the compiler to pick between a type and the component.
import type { DynamicTree, TreeNode as TreeNodeData } from "../../types/DynamicTree";
import type { ColumnAction } from "../../types/SearchableTable";
import { TREE_CONTEXT } from "./treeContext";

// One node, recursing into its children. Modelled on DynamicFormContainer (the
// package's other self-recursive SFC).
//
// Node state and handlers come from provide/inject rather than props+emits: a node
// 6 levels deep would otherwise have to bubble every click and drop through 6
// parents, and every intermediate node would need to re-declare the events. The
// tree root provides once; every node injects.
const props = defineProps<{
	node: TreeNodeData;
	schema: DynamicTree;
}>();

const ctx = inject(TREE_CONTEXT)!;

const nodeId = computed(() => String(props.node.id));
const hasChildren = computed(() => props.node.children.length > 0);
const isExpanded = computed(() => ctx.expanded.value.has(nodeId.value));
const isMatch = computed(() => ctx.matched.value.has(nodeId.value));

// The action column is rendered separately (on the right of the node line), so it
// is excluded from the inline columns.
const columns = computed(() => props.schema.columns.filter((c) => !c.has_action && c.show_in_table));
const actionColumn = computed(() => props.schema.columns.find((c) => c.has_action));

const hint = computed(() => ctx.drag.dropHint(nodeId.value));
</script>

<template>
  <li>
    <div
      class="group relative flex items-center gap-2 rounded-lg py-2 pe-2 transition"
      :class="[
        ctx.drag.isDragging(nodeId) ? 'opacity-40' : '',
        isMatch ? 'bg-primary/10' : 'hover:bg-gray-50 dark:hover:bg-white/5',
        hint === 'inside' ? 'ring-2 ring-inset ring-primary/60' : '',
      ]"
      :style="{ paddingInlineStart: `${node.depth * 1.25 + 0.25}rem` }"
      :draggable="schema.reorderable"
      @dragstart="ctx.drag.start($event, nodeId)"
      @dragover="ctx.drag.over($event, nodeId)"
      @dragleave="ctx.drag.leave(nodeId)"
      @dragend="ctx.drag.end()"
      @drop="ctx.onDrop($event)">
      <!-- Drop-between indicators. `inside` is shown as a ring on the row itself. -->
      <span
        v-if="hint === 'before'"
        class="pointer-events-none absolute inset-x-0 top-0 h-0.5 rounded bg-primary" />
      <span
        v-if="hint === 'after'"
        class="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 rounded bg-primary" />

      <GripVerticalIcon
        v-if="schema.reorderable"
        class="h-4 w-4 shrink-0 cursor-grab text-gray-300 opacity-0 transition group-hover:opacity-100 dark:text-gray-600" />

      <!-- Chevron: rotates down when open, and flips under RTL so it always points
           at the content it reveals. -->
      <button
        v-if="hasChildren"
        type="button"
        class="flex h-5 w-5 shrink-0 items-center justify-center rounded text-gray-400 transition hover:bg-primary/10 hover:text-primary"
        :aria-expanded="isExpanded"
        @click.stop="ctx.toggle(nodeId)">
        <ChevronRightIcon
          class="h-4 w-4 transition-transform rtl:-rotate-180"
          :class="isExpanded ? 'rotate-90 rtl:rotate-90' : ''" />
      </button>
      <span
        v-else
        class="h-5 w-5 shrink-0" />

      <div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
        <DynamicCell
          v-for="column in columns"
          :key="column.search_key"
          :entity="node.row"
          :column="column"
          @dynamic-emit="(a: ColumnAction) => ctx.onAction(a)" />
      </div>

      <div
        v-if="actionColumn"
        class="shrink-0 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
        <DynamicCell
          :entity="node.row"
          :column="actionColumn"
          @dynamic-emit="(a: ColumnAction) => ctx.onAction(a)" />
      </div>
    </div>

    <ul v-if="hasChildren && isExpanded">
      <TreeNode
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :schema="schema" />
    </ul>
  </li>
</template>
