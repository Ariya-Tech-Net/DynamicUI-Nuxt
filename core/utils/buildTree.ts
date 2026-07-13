import type { TreeNode } from "../types/DynamicTree";
import type { TableColumn } from "../types/SearchableTable";

// Turning the table's flat rows into a tree. Pure functions, no Vue — the tree
// components stay thin and this stays testable.

const key = (v: any): string => String(v);

/**
 * Nest flat rows by their parent key.
 *
 * Two cases the naive "group by parent" version gets wrong, and which matter with
 * real data because the backend paginates/filters independently of hierarchy:
 *
 *   • ORPHANS — a row whose parent is not in the payload (filtered out, soft
 *     deleted, or on another page). Dropping it silently loses data, so orphans
 *     are promoted to roots instead.
 *   • CYCLES — a row that is its own ancestor (bad data, or a botched move).
 *     A plain recursive walk would never terminate; anything still unvisited after
 *     the roots are walked is promoted to a root, which breaks the cycle.
 */
export function buildTree(
	rows: Record<string, any>[],
	idKey = "id",
	parentKey = "parent_id",
): TreeNode[] {
	const nodes = new Map<string, TreeNode>();

	for (const row of rows ?? [])
	{
		const id = row?.[idKey];
		if (id === null || id === undefined)
		{
			continue; // a row with no id can't be placed
		}
		nodes.set(key(id), { id, parentId: row[parentKey] ?? null, depth: 0, row, children: [] });
	}

	const roots: TreeNode[] = [];

	for (const node of nodes.values())
	{
		const parent = node.parentId === null || node.parentId === undefined
			? undefined
			: nodes.get(key(node.parentId));

		// No parent in the payload (root, or orphan) → top level.
		if (!parent || parent === node)
		{
			roots.push(node);
			continue;
		}
		parent.children.push(node);
	}

	// Depth-stamp everything reachable from a root. Whatever is left over is inside
	// a cycle: promote those to roots so they still render instead of vanishing.
	const seen = new Set<string>();
	const stamp = (node: TreeNode, depth: number) => {
		if (seen.has(key(node.id)))
		{
			return;
		}
		seen.add(key(node.id));
		node.depth = depth;
		for (const child of node.children)
		{
			stamp(child, depth + 1);
		}
	};

	for (const root of roots)
	{
		stamp(root, 0);
	}

	for (const node of nodes.values())
	{
		if (!seen.has(key(node.id)))
		{
			node.children = node.children.filter((child) => !seen.has(key(child.id)));
			roots.push(node);
			stamp(node, 0);
		}
	}

	return roots;
}

/** Every id on the path from a node down through its descendants. */
export function collectIds(nodes: TreeNode[], into: Set<string> = new Set()): Set<string> {
	for (const node of nodes)
	{
		into.add(key(node.id));
		collectIds(node.children, into);
	}
	return into;
}

/** The ids to expand so that `defaultExpandDepth` levels are open. -1 ⇒ all. */
export function idsToDepth(nodes: TreeNode[], depth: number): Set<string> {
	const open = new Set<string>();
	if (depth === 0)
	{
		return open;
	}
	const walk = (list: TreeNode[], level: number) => {
		for (const node of list)
		{
			if (!node.children.length)
			{
				continue;
			}
			if (depth < 0 || level < depth)
			{
				open.add(key(node.id));
				walk(node.children, level + 1);
			}
		}
	};
	walk(nodes, 0);
	return open;
}

/** The text a node contributes to search — every displayable column's value. */
function nodeText(node: TreeNode, columns: TableColumn[]): string {
	return columns
		.filter((column) => !column.has_action)
		.map((column) => node.row[column.display_key] ?? node.row[column.search_key])
		.filter((v) => v !== null && v !== undefined)
		.join(" ")
		.toLowerCase();
}

export interface TreeSearchResult {
	/** The pruned tree: matches, plus the ancestors needed to reach them. */
	nodes: TreeNode[];
	/** Ancestors of matches — expand these so the hits are actually visible. */
	expand: Set<string>;
	/** The matching nodes themselves, for highlighting. */
	matched: Set<string>;
}

/**
 * Filter the tree to nodes matching `query`.
 *
 * A hit KEEPS ITS ANCESTOR CHAIN (otherwise a deep match would be unreachable) and
 * keeps its whole subtree (so you can see what's under a match). Ancestors kept
 * only as a path are returned in `expand`, so the caller can auto-open them —
 * matching a leaf 4 levels down is useless if the branches stay shut.
 *
 * Returns the original nodes untouched when the query is empty.
 */
export function searchTree(
	nodes: TreeNode[],
	query: string,
	columns: TableColumn[],
): TreeSearchResult {
	const q = query.trim().toLowerCase();
	if (!q)
	{
		return { nodes, expand: new Set(), matched: new Set() };
	}

	const expand = new Set<string>();
	const matched = new Set<string>();

	const walk = (list: TreeNode[]): TreeNode[] => {
		const kept: TreeNode[] = [];

		for (const node of list)
		{
			const hit = nodeText(node, columns).includes(q);
			const keptChildren = walk(node.children);

			if (hit)
			{
				matched.add(key(node.id));
				// Keep the full subtree of a match, not just the matching children.
				kept.push(node);
			}
			else if (keptChildren.length)
			{
				// Kept only as a path to a deeper match — open it.
				expand.add(key(node.id));
				kept.push({ ...node, children: keptChildren });
			}
		}

		return kept;
	};

	return { nodes: walk(nodes), expand, matched };
}

/**
 * Is `maybeAncestor` an ancestor of (or the same node as) `node`? Guards a drop:
 * dragging a node into its own descendant would detach that whole branch from the
 * tree — the classic way to lose a subtree.
 */
export function isAncestor(maybeAncestor: TreeNode, node: TreeNode): boolean {
	if (key(maybeAncestor.id) === key(node.id))
	{
		return true;
	}
	return maybeAncestor.children.some((child) => isAncestor(child, node));
}

/** Find a node anywhere in the forest. */
export function findNode(nodes: TreeNode[], id: string | number): TreeNode | null {
	for (const node of nodes)
	{
		if (key(node.id) === key(id))
		{
			return node;
		}
		const hit = findNode(node.children, id);
		if (hit)
		{
			return hit;
		}
	}
	return null;
}
