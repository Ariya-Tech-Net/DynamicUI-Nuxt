import type { ComputedRef, InjectionKey, Ref } from "vue";
import type { ColumnAction, TableColumn } from "../../types/SearchableTable";
import type { useDragOrder } from "../../composables/useDragOrder";

/**
 * What DynamicTree provides and every TreeNode injects.
 *
 * Same pattern as SHOW_ACTION in useDynamicShow: a node nested N levels deep must
 * not have to bubble clicks and drops through N parents, each re-declaring the
 * events. The root provides once; nodes inject directly.
 */
export interface TreeContext {
	expanded: Ref<Set<string>> | ComputedRef<Set<string>>;
	matched: Ref<Set<string>> | ComputedRef<Set<string>>;
	toggle: (id: string) => void;
	onAction: (action: ColumnAction) => void;
	onDrop: (event: DragEvent) => void;
	drag: ReturnType<typeof useDragOrder>;

	/**
	 * Every visible column, in declared order — actions column included, rendered in
	 * place (not split out and pushed to the end). The first one shares its cell with
	 * the chevron/indent; the rest each get their own grid track.
	 */
	columns: ComputedRef<TableColumn[]>;
	/**
	 * The shared `grid-template-columns`. The header row and EVERY node row use the
	 * exact same track list — that is the only way a value stays under its header
	 * once nodes sit at different depths. Indentation is padding INSIDE the first
	 * cell, never a margin on the row, which would shear the other columns out of
	 * alignment as the tree gets deeper.
	 */
	gridTemplate: ComputedRef<string>;
}

export const TREE_CONTEXT: InjectionKey<TreeContext> = Symbol.for("dynamic-ui-tree-context");
