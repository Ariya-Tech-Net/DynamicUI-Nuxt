<script setup lang="ts">
import { computed, provide, ref, watch } from "vue";
import { InboxIcon, LoaderIcon, SearchIcon } from "lucide-vue-next";
import TreeNode from "./TreeNode.vue";
import DynamicDeleteModal from "../table/DynamicDeleteModal.vue";
import { TREE_CONTEXT } from "./treeContext";
import type { DynamicTree, TreeMove } from "../../types/DynamicTree";
import type { ColumnAction } from "../../types/SearchableTable";
import { buildTree, findNode, idsToDepth, isAncestor, searchTree } from "../../utils/buildTree";
import { useDragOrder } from "../../composables/useDragOrder";
import { useDynamicUi } from "../../context";

// The tree view (NUXT_INTEGRATION.md §8).
//
// It takes the SAME flat rows the table endpoint returns — each carrying a parent
// key — and nests them here. So the backend needs no recursive resource, no CTE and
// no new row format; ask it for an UNPAGINATED collection and pass it straight in.
const props = withDefaults(
	defineProps<{
		schema: DynamicTree;
		/** The flat rows, exactly as the index endpoint returns them. */
		rows?: Record<string, any>[];
		loading?: boolean;
		emptyMessage?: string;
	}>(),
	{ rows: () => [] },
);

const emits = defineEmits<{
	(e: "dynamicEmit", action: ColumnAction): void;
	/** A node was dragged. Emitted ALWAYS; also POSTed when `reorderUrl` is set. */
	(e: "move", move: TreeMove): void;
	/** A node was deleted, or a move was persisted — the host should refetch. */
	(e: "refresh"): void;
}>();

const { tr: t, http, notify } = useDynamicUi();

const query = ref("");
const expanded = ref<Set<string>>(new Set());

// --- Columns ------------------------------------------------------------------

// EVERY visible column, in the order the schema declares them — an actions column
// included. It is NOT split out and pushed to the end: a `has_action` column stays
// exactly where it was declared (first, middle or last), and its cell renders the
// action buttons through DynamicCell's own `has_action` branch, precisely as a real
// table row does. Pulling it out was what shoved the action to the row's end and slid
// every column after it under the wrong header ("the whole row is messed up").
const columns = computed(() =>
	props.schema.columns.filter((c) => c.show_in_table !== false),
);

/**
 * One track list, shared by the header row and every node row — that is what keeps a
 * value under its header once nodes sit at different depths.
 *
 * The first track is flexible and absorbs the indentation (which is padding inside
 * that cell, never a margin on the row — a margin would shove every other column
 * right and shear the alignment the deeper a node sat). The rest are FIXED lengths,
 * deliberately not a `minmax(min, max)` RANGE.
 *
 * The header and every node row are each their OWN `display: grid` — there's no
 * single shared grid tying them together, just the same template STRING applied to
 * each. A range track (`minmax(4rem, 10rem)`, `minmax(0, auto)`) resolves its actual
 * width from the max-content size of whatever landed in THAT column in THAT
 * particular grid instance — so the header (short label) and each row (its own
 * value's length) independently compute a DIFFERENT width for "the same" column the
 * moment cell content lengths differ, and the header stops lining up with the body
 * ("head and cells are not lined"). A fixed length has nothing to resolve from
 * content, so it comes out byte-for-byte identical everywhere the template string is
 * used — trading content-hugging width for guaranteed alignment, same trade-off a
 * `table-layout: fixed` HTML table makes.
 */
/**
 * How far the first header must be inset to land over the first cell's VALUE.
 *
 * A row's first cell is: [grip 1rem + gap 0.375rem]? + [chevron 1.25rem + gap 0.375rem].
 * Derived from those numbers rather than eyeballed, so the header cannot drift out of
 * alignment when the grip is toggled by `reorderable`.
 */
const firstHeaderInset = computed(() => {
	const chevron = 1.25 + 0.375;
	const grip = props.schema.reorderable ? 1 + 0.375 : 0;
	return `${chevron + grip}rem`;
});

const gridTemplate = computed(() =>
	columns.value
		.map((column, index) => {
			// The first track keeps a floor (not `minmax(0, …)`) so the name column can't
			// be crushed to nothing on a narrow screen — instead the grid grows past the
			// viewport and the scroll wrapper below takes over. On desktop the 1fr still
			// expands freely, and it also absorbs the indentation of nested nodes.
			if (index === 0) {
				return "minmax(8rem, 1fr)";
			}
			// An actions column is only ever a couple of icons, so it gets a narrower
			// fixed track than a data column — but still fixed, for the same reason.
			if (column.has_action) {
				return "6rem";
			}
			return "8rem";
		})
		.join(" "),
);

// The tree draws from its OWN copy of the rows, so a drop can be shown at once
// (optimistic) instead of waiting for the save and the refetch — without it the node
// sat in its old place until the reload landed. Every new `rows` from the host
// (the refetch, a delete, a search) replaces the copy, so the server stays the truth:
// a refused move is undone by that same refetch.
const localRows = ref<Record<string, any>[]>(props.rows ?? []);
watch(
	() => props.rows,
	(rows) => {
		localRows.value = rows ?? [];
	},
);

const tree = computed(() => buildTree(localRows.value, props.schema.idKey, props.schema.parentKey));

const result = computed(() => searchTree(tree.value, query.value, props.schema.columns));
const visible = computed(() => result.value.nodes);
const matched = computed(() => result.value.matched);

// Seed the open nodes from the schema on the first load. After that a refetch only
// PRUNES ids that no longer exist (a delete) and opens nodes that are new — it never
// re-seeds: a reorder used to change the watched key (it hashed the roots in order),
// which shut every branch the user had opened on each drag.
const allIds = computed(() =>
	localRows.value
		.map((row) => row?.[props.schema.idKey ?? "id"])
		.filter((id) => id !== null && id !== undefined)
		.map(String)
		.sort()
		.join(","),
);
let seeded = false;
watch(
	allIds,
	(now, before) => {
		const seed = idsToDepth(tree.value, props.schema.defaultExpandDepth ?? 1);
		if (!seeded || !before) {
			seeded = localRows.value.length > 0;
			expanded.value = seed;
			return;
		}
		const present = new Set(now ? now.split(",") : []);
		const old = new Set(before.split(","));
		const next = new Set<string>();
		expanded.value.forEach((id) => present.has(String(id)) && next.add(id));
		// A node that just appeared opens the way the schema would have opened it.
		seed.forEach((id) => !old.has(String(id)) && next.add(id));
		expanded.value = next;
	},
	{ immediate: true },
);

// A search hit deep in the tree is useless if its branches stay shut, so open every
// ancestor on the path to a match. Merged (not replaced) so manual toggles survive.
watch(
	() => result.value.expand,
	(toOpen) => {
		if (!toOpen.size) {
			return;
		}
		const next = new Set(expanded.value);
		toOpen.forEach((id) => next.add(id));
		expanded.value = next;
	},
);

const toggle = (id: string) => {
	const next = new Set(expanded.value);
	next.has(id) ? next.delete(id) : next.add(id);
	expanded.value = next;
};

// --- Drag: reorder + re-parent -------------------------------------------------

// Refuse to drop a node inside its own subtree. Without this the dragged branch is
// detached from the tree entirely — it becomes its own parent's ancestor and simply
// disappears on the next render.
const canDrop = (dragId: string, targetId: string) => {
	const dragged = findNode(tree.value, dragId);
	const target = findNode(tree.value, targetId);
	return !!dragged && !!target && !isAncestor(dragged, target);
};

const drag = useDragOrder({ allowInside: true, canDrop });

/** Where does the dragged node land — under which parent, at which index? */
function resolveMove(dragId: string, targetId: string, position: string): TreeMove | null {
	const target = findNode(tree.value, targetId);
	if (!target) {
		return null;
	}

	// `position` is the index among the NEW siblings (§8.6), so the dragged node must not
	// count itself: with it in, a move DOWN under the same parent landed one place low.
	const withoutDragged = <T extends { id: any }>(nodes: T[]) => nodes.filter((n) => String(n.id) !== String(dragId));

	if (position === "inside") {
		// Dropped ON a node → becomes its last child.
		return { id: dragId, parent_id: target.id, position: withoutDragged(target.children).length };
	}

	// Dropped BETWEEN nodes → same parent as the target, beside it.
	const parent = target.parentId === null ? null : findNode(tree.value, target.parentId);
	const siblings = withoutDragged(parent ? parent.children : tree.value);
	const index = siblings.findIndex((n) => String(n.id) === String(target.id));

	return {
		id: dragId,
		parent_id: parent ? parent.id : null,
		position: position === "before" ? index : index + 1,
	};
}

async function onDrop(event: DragEvent) {
	const dropped = drag.drop(event);
	if (!dropped) {
		return;
	}

	const move = resolveMove(dropped.id, dropped.target.id, dropped.target.position);
	if (!move) {
		return;
	}

	emits("move", move);
	applyLocally(dropped.id, dropped.target.id, dropped.target.position, move.parent_id);

	// With a reorderUrl the tree persists the move itself — same principle as
	// DynamicDeleteModal owning its DELETE — so a host gets working drag-and-drop
	// with no extra wiring. Without one, the `move` emit above is the whole contract.
	if (!props.schema.reorderUrl) {
		return;
	}

	try {
		await http(props.schema.reorderUrl, { method: "POST", body: move });
		notify.success(t("ui.done", "Done"));
		emits("refresh");
	}
	catch {
		notify.error(t("ui.error", "Something went wrong"));
		// The move did NOT persist, so the local tree must not keep showing it.
		emits("refresh");
	}
}

/**
 * Show a drop at once: re-parent the dragged row and place it in the flat list next
 * to its target. buildTree keeps siblings in list order, so the list position IS the
 * sibling position. "inside" goes after the target's last descendant (its last child).
 */
function applyLocally(dragId: string, targetId: string, position: string, parentId: unknown): void {
	const idKey = props.schema.idKey ?? "id";
	const parentKey = props.schema.parentKey ?? "parent_id";
	const rows = [...localRows.value];
	const from = rows.findIndex((r) => String(r?.[idKey]) === String(dragId));
	if (from < 0) {
		return;
	}
	const [moved] = rows.splice(from, 1);
	const updated = { ...moved, [parentKey]: parentId ?? null };

	let at = rows.findIndex((r) => String(r?.[idKey]) === String(targetId));
	if (at < 0) {
		return;
	}
	if (position === "after") {
		at += 1;
	}
	else if (position === "inside") {
		// After the target's last child already in the list (or right after the target).
		let last = at;
		rows.forEach((r, i) => {
			if (String(r?.[parentKey]) === String(targetId)) {
				last = Math.max(last, i);
			}
		});
		at = last + 1;
		expanded.value = new Set(expanded.value).add(String(targetId));
	}
	rows.splice(at, 0, updated);
	localRows.value = rows;
}

// --- Node actions --------------------------------------------------------------

const isDeleteModalOpen = ref(false);
const deleteLink = ref("");

const onAction = (action: ColumnAction) => {
	if (action.emitName == "deleteButtonClicked") {
		deleteLink.value = action.link;
		isDeleteModalOpen.value = true;
		return;
	}
	emits("dynamicEmit", action);
};

function onDeleted() {
	isDeleteModalOpen.value = false;
	emits("refresh");
}

provide(TREE_CONTEXT, {
	expanded,
	matched,
	toggle,
	onAction,
	onDrop,
	drag,
	columns,
	gridTemplate,
});
</script>

<template>
  <div class="ui-table-shell dui-tree p-3">
    <div
      v-if="schema.searchable"
      class="relative mb-3">
      <SearchIcon class="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        v-model="query"
        type="search"
        class="ui-input ps-9"
        :placeholder="t('ui.search', 'Search…')">
    </div>

    <div
      v-if="loading"
      class="flex flex-col items-center justify-center gap-3 py-16 text-gray-400">
      <LoaderIcon class="h-9 w-9 animate-spin text-primary" />
      <span class="text-sm">{{ t("ui.loading", "Loading…") }}</span>
    </div>

    <div
      v-else-if="!visible.length"
      class="flex flex-col items-center justify-center gap-2 py-16 text-gray-400 dark:text-gray-500">
      <InboxIcon class="h-10 w-10 opacity-60" />
      <span class="text-sm">
        {{ query ? t("ui.no_results", "No matches") : (emptyMessage ?? t("ui.no_data", "No data available")) }}
      </span>
    </div>

    <template v-else>
      <!-- Horizontal scroll wrapper. The tree is a grid with fixed column floors, so on
           a narrow screen its columns sum past the viewport. The shell is
           `overflow-hidden`, which would CLIP the right-hand columns (including the
           actions) out of reach on mobile — exactly as a real table would, this scrolls
           instead. Header and rows both live in here and share one grid template, so
           they scroll together and stay column-aligned. -->
      <div class="overflow-x-auto">
      <!-- Column headers. Same `grid-template-columns` as every node row (from the
           shared context), so a value always sits under its own header no matter how
           deep its node is. The first header is offset by the width of the grip +
           chevron that precede the first cell's value. -->
      <!-- No background of its own: `.table-header` already carries the themed gradient
           (and its dark-mode variant), and painting a second surface underneath it made
           the header double-tinted and muddy in dark mode. The theme class owns the
           look, exactly as it does for a real table. -->
      <div
        class="grid items-center overflow-hidden rounded-t-lg"
        :style="{ gridTemplateColumns: gridTemplate }">
        <!-- The first header is inset by the EXACT width of the affordances that
             precede the first cell's value on a row (grip + chevron + their gaps),
             computed from the same numbers rather than eyeballed — otherwise the
             header sits a few pixels off its own column and the whole thing reads
             as broken. -->
        <!-- `!px-3 text-start` on every header, matching the row cells exactly.
             `.table-header` ships `px-6`, but the rows use `px-3` — a 24px vs 12px
             gutter is precisely why the headers sat off to one side of their own
             columns. Same padding, same alignment, or they cannot line up. -->
        <div
          class="table-header !px-0 truncate text-start"
          :style="{ paddingInlineStart: firstHeaderInset }">
          {{ columns[0]?.display_name }}
        </div>
        <div
          v-for="column in columns.slice(1)"
          :key="column.search_key"
          class="table-header !px-3 truncate text-start">
          {{ column.display_name }}
        </div>
      </div>

      <ul class="m-0 list-none p-0">
        <TreeNode
          v-for="node in visible"
          :key="node.id"
          :node="node"
          :schema="schema" />
      </ul>
      </div>
    </template>

    <DynamicDeleteModal
      v-if="isDeleteModalOpen"
      :is-open="isDeleteModalOpen"
      :delete-link="deleteLink"
      @deleted="onDeleted"
      @close="isDeleteModalOpen = false" />
  </div>
</template>
