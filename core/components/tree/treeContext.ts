import type { ComputedRef, InjectionKey, Ref } from "vue";
import type { ColumnAction } from "../../types/SearchableTable";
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
}

export const TREE_CONTEXT: InjectionKey<TreeContext> = Symbol.for("dynamic-ui-tree-context");
