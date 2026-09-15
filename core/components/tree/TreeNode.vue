<script setup lang="ts">
import { computed, inject } from "vue";
import { ChevronRightIcon, GripVerticalIcon, PlusIcon } from "lucide-vue-next";
import DynamicCell from "../base/DynamicCell.vue";
// The TYPE is aliased: this SFC refers to ITSELF as <TreeNode> in the template
// (Vue resolves a self-recursive component by filename), so a same-named import in
// scope is asking the compiler to pick between a type and the component.
import type { DynamicTree, TreeNode as TreeNodeData } from "../../types/DynamicTree";
import type { ColumnAction } from "../../types/SearchableTable";
import { TREE_CONTEXT } from "./treeContext";
import { buildRowLink, isExternalLink, toInternalPath } from "../../utils/columnCell";
import { useDynamicUi } from "../../context";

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

const hint = computed(() => ctx.drag.dropHint(nodeId.value));

// Depth shading. The ink is a CSS variable (dark on light surfaces, light on dark —
// see `.dui-tree` in the stylesheet), so one rule tints correctly in both themes.
// Capped, or a deep branch bottoms out at solid black (or solid white).
//
// Applied as a background-IMAGE, not a background-color. An inline background-color
// beats the `hover:bg-*` class outright, so every tinted row — i.e. every child — lost
// its hover highlight entirely. A background image paints ABOVE the background colour,
// and this one is translucent, so the hover colour shows through beneath it and both
// survive.
const tint = computed(() => {
	if (!props.node.depth) {
		return undefined;
	}
	const alpha = Math.min(props.node.depth * 0.03, 0.1);
	const ink = `rgb(var(--dui-tree-tint) / ${alpha})`;
	return `linear-gradient(${ink}, ${ink})`;
});

// Indentation lives INSIDE the first cell. Putting it on the row would push every
// other column right along with it, and the values would stop lining up under their
// headers the deeper the node sat.
const indent = computed(() => `${props.node.depth * 1.25}rem`);

// --- Add child ----------------------------------------------------------------
//
// `schema.createUrl` carrying a `:token` is an ADD-CHILD template (§8.3): it only
// means anything against a row, so it belongs on the node rather than in the page
// header — which is exactly why the header button refuses to navigate one. A plain
// URL is the header's create link instead, and gets no per-node button, or every
// node would sprout a duplicate of the page's own Create.
//
// Tokens are substituted by `buildRowLink`, the same helper a `linkAddress` cell
// uses, so `:id` / `:slug` / `:parent_id` resolve identically here.
const { tr: t, navigate } = useDynamicUi();

const childLink = computed(() => {
	const template = props.schema.createUrl;
	if (!template || !/:[A-Za-z_][A-Za-z0-9_]*/.test(template)) {
		return null;
	}
	return buildRowLink(template, props.node.row);
});

function addChild() {
	const link = childLink.value;
	if (!link) {
		return;
	}
	if (isExternalLink(link)) {
		window.open(link, "_blank", "noopener,noreferrer");
		return;
	}
	navigate(toInternalPath(link));
}
</script>

<template>
  <li>
    <!-- A table row, not a card: no gap, no rounding, a divider under each row and
         the same cell padding the header uses — so the tree reads as a table whose
         rows happen to nest. -->
    <div
      class="group relative grid items-center border-b border-gray-100 py-2 text-sm text-gray-700 transition dark:border-white/10 dark:text-gray-200"
      :class="[
        ctx.drag.isDragging(nodeId) ? 'opacity-40' : 'hover:bg-primary/10 dark:hover:bg-primary/15',
        isMatch ? 'ring-1 ring-inset ring-primary/40' : '',
        hint === 'inside' ? 'ring-2 ring-inset ring-primary/60' : '',
      ]"
      :style="{ gridTemplateColumns: ctx.gridTemplate.value, backgroundImage: tint }"
      :draggable="schema.reorderable"
      @dragstart="ctx.drag.start($event, nodeId)"
      @dragover="ctx.drag.over($event, nodeId)"
      @dragleave="ctx.drag.leave(nodeId)"
      @dragend="ctx.drag.end()"
      @drop="ctx.onDrop($event)">
      <!-- Drop-between indicators. `inside` shows as a ring on the row itself. -->
      <span
        v-if="hint === 'before'"
        class="pointer-events-none absolute inset-x-0 top-0 h-0.5 rounded bg-primary" />
      <span
        v-if="hint === 'after'"
        class="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 rounded bg-primary" />

      <!-- First cell: indent + grip + chevron + the first column's value. -->
      <div
        class="flex min-w-0 items-center gap-1.5 pe-3"
        :style="{ paddingInlineStart: indent }">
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

        <DynamicCell
          v-if="ctx.columns.value[0]"
          :entity="node.row"
          :column="ctx.columns.value[0]"
          class="min-w-0 truncate"
          @dynamic-emit="(a: ColumnAction) => ctx.onAction(a)" />

        <!-- Add a child under THIS node. Hover-revealed like the grip, so a wide tree
             isn't a wall of plus signs, but `focus-visible` keeps it reachable by
             keyboard — an opacity-0 control is still tabbable and would otherwise be
             invisible while focused. `shrink-0` so it survives a long node name. -->
        <button
          v-if="childLink"
          type="button"
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded text-gray-400 opacity-0 transition hover:bg-primary/10 hover:text-primary focus-visible:opacity-100 group-hover:opacity-100"
          :title="t('ui.create', 'Create')"
          :aria-label="t('ui.create', 'Create')"
          @click.stop="addChild">
          <PlusIcon class="h-3.5 w-3.5" />
        </button>
      </div>

      <!-- Remaining columns, in declared order. `px-3 text-start` is EXACTLY what the
           header cells use — same padding, same alignment — which is the only way a
           value sits under its own header instead of merely near it. An actions column
           is just another column here: DynamicCell renders its buttons in place, so the
           action lands under its own header wherever the schema declared it, rather than
           being yanked to the row's end. -->
      <div
        v-for="column in ctx.columns.value.slice(1)"
        :key="column.search_key"
        class="min-w-0 truncate px-3 text-start">
        <DynamicCell
          :entity="node.row"
          :column="column"
          @dynamic-emit="(a: ColumnAction) => ctx.onAction(a)" />
      </div>
    </div>

    <ul
      v-if="hasChildren && isExpanded"
      class="m-0 list-none p-0">
      <TreeNode
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :schema="schema" />
    </ul>
  </li>
</template>
