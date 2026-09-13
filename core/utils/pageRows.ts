// Pulling the rows out of an `index` response (NUXT_INTEGRATION.md §4, §10).
//
// A dynamic page's `dataUrl` points at the resource's ordinary index endpoint, and
// that endpoint answers with "a standard Laravel paginated collection under the
// resource key" — `{ "products": { "data": [...], "total": 91, "last_page": 5 } }`.
// The resource key varies per resource, which is why a §10 descriptor carries
// `dataKey` alongside `dataUrl`.
//
// But `dataKey` is OPTIONAL, and three response shapes show up in practice: the
// keyed paginated collection above, a bare `{ data: [...] }`, and a plain array
// (§8.2 serves trees unpaginated). Both the table branch and the tree branch of
// DynamicPageComponent need all three handled, and hand-rolling that twice is
// exactly how the two drift — so it lives here once.

/** Rows plus the paging meta a `TableData` needs written back onto it. */
export interface ExtractedRows {
	rows: Record<string, any>[];
	total: number;
	lastPage: number;
}

const EMPTY: ExtractedRows = { rows: [], total: 0, lastPage: 1 };

/** A paginated collection: `{ data: [...], total, last_page }`. */
function isPaginated(value: any): boolean {
	return Boolean(value) && typeof value === "object" && Array.isArray(value.data);
}

/** Read a paginated collection, tolerating a missing `total` / `last_page`. */
function fromPaginated(collection: any): ExtractedRows {
	const rows = collection.data as Record<string, any>[];
	return {
		rows,
		// An unpaginated endpoint (a tree) sends neither counter. Falling back to the
		// row count — rather than 0 — keeps the paginator honest instead of claiming
		// the result set is empty while rows are on screen.
		total: typeof collection.total === "number" ? collection.total : rows.length,
		lastPage: typeof collection.last_page === "number" ? collection.last_page : 1,
	};
}

/**
 * Rows + paging meta from an index response.
 *
 * Resolution order: the named `dataKey`, then a bare top-level `data`, then the
 * first value on the root that looks like a paginated collection, then a root-level
 * array. Anything else yields no rows rather than throwing — a page that renders
 * "no results" is a far better failure than one that white-screens, and the caller
 * cannot fix a payload it didn't shape.
 */
export function extractRows(response: any, dataKey?: string | null): ExtractedRows {
	if (!response) return EMPTY;

	// A root-level array: `[ {...}, {...} ]`.
	if (Array.isArray(response)) {
		return { rows: response, total: response.length, lastPage: 1 };
	}

	if (typeof response !== "object") return EMPTY;

	// 1. The key the descriptor named.
	if (dataKey && response[dataKey] !== undefined) {
		const named = response[dataKey];
		if (isPaginated(named)) return fromPaginated(named);
		if (Array.isArray(named)) return { rows: named, total: named.length, lastPage: 1 };
	}

	// 2. A bare `{ data: [...] }` — the collection IS the root.
	if (isPaginated(response)) return fromPaginated(response);

	// 3. No usable key: take the first value that looks like a collection. This is
	// what lets a backend omit `dataKey` entirely for the common one-collection
	// response, rather than every descriptor having to repeat the resource name.
	for (const value of Object.values(response)) {
		if (isPaginated(value)) return fromPaginated(value);
	}
	for (const value of Object.values(response)) {
		if (Array.isArray(value)) {
			const rows = value as Record<string, any>[];
			return { rows, total: rows.length, lastPage: 1 };
		}
	}

	return EMPTY;
}
