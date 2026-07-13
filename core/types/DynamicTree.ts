import type { TableColumn } from './SearchableTable'

// The `tree_data` object returned by `indexTreeData` (NUXT_INTEGRATION.md §8).
//
// A tree is NOT a second row format. The backend keeps returning the same FLAT
// rows the table endpoint returns — each carrying a parent key — and the frontend
// nests them (see utils/buildTree). That means the existing index endpoint, its
// Resource, its filters and its sorting all work unchanged; the only new thing is
// this schema, which says how to interpret the flatness.
//
// The trade-off is deliberate: the whole tree is loaded at once (ask the backend
// for an unpaginated collection), which is right for categories/menus/org charts
// and wrong for a hundred thousand nodes.
export interface DynamicTree {
    /** Node columns, rendered by the same display_type dispatch as a table row. */
    columns: TableColumn[];

    /** Row key holding the node's own id. */
    idKey: string;
    /** Row key holding the id of the node's parent; null/absent ⇒ a root node. */
    parentKey: string;
    /** Row key holding the sibling sort position (only used when reorderable). */
    positionKey?: string | null;

    /** How many levels start expanded. 0 = all collapsed, -1 = expand everything. */
    defaultExpandDepth: number;

    /** Show the client-side search box. */
    searchable: boolean;

    /** Allow drag to re-order siblings and re-parent nodes. */
    reorderable: boolean;
    /**
     * Where a move is persisted. The frontend POSTs { id, parent_id, position }
     * here itself (like DynamicDeleteModal owns its own DELETE), so a host needs
     * no extra wiring. Absent ⇒ the tree emits `move` and the host persists it.
     */
    reorderUrl?: string | null;

    /** Optional "add child" link template; `:id` is the parent's id. */
    createUrl?: string | null;
}

/** A row nested by buildTree(). `row` is the untouched API row. */
export interface TreeNode {
    id: string | number;
    parentId: string | number | null;
    depth: number;
    row: Record<string, any>;
    children: TreeNode[];
}

/** What a drag produces — and exactly what gets POSTed to `reorderUrl`. */
export interface TreeMove {
    id: string | number;
    /** The new parent, or null when the node is dropped at the root. */
    parent_id: string | number | null;
    /** The node's new 0-based index among its siblings. */
    position: number;
}
