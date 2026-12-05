// Types for read-only detail pages — the `DynamicShow` contract.
// See doc/NUXT_INTEGRATION.md §6.
import type { BadgePair } from "./SearchableTable";

export type ShowFieldType =
	| "text"
	| "number"
	| "money"
	| "boolean"
	| "date"
	| "datetime"
	| "badge"
	| "link"
	| "image"
	| "email"
	| "phone"
	| "color"
	| "tags"
	| "rating" // filled stars out of `max`; value is a number (3 of 5 ⇒ 3 gold, 2 gray)
	| "actions" // the cell value is a ColumnAction[] — rendered as buttons, not text
	| "html"
	| "map"; // read-only map pin; value is { lat, lng } (§6.3)

// A single labelled value (§6.3).
export interface ShowField {
	label: string;
	value?: unknown;
	type: ShowFieldType;
	icon?: string; // Lucide icon name
	badge?: BadgePair; // when type = 'badge'
	href?: string; // when type = 'link'
	currency?: string; // when type = 'money' — appended to the formatted amount
	max?: number; // when type = 'rating' — how many stars (default 5)
	// `->onlineStatus($value)`: a presence dot before the value (§6.3) —
	// online/away/busy/offline; `status_labels` is value → label for its tooltip.
	status?: string;
	status_labels?: Record<string, string>;
	colSpan?: number;
}

// A page/list/table button (§6.4): emit an event or navigate/call a link.
export interface ShowAction {
	label: string;
	icon?: string;
	emitName?: string; // present ⇒ emit; else use link
	link?: string;
	method?: "GET" | "POST" | "PUT" | "DELETE";
	tailwindClasses?: string;
	/** Same enum, for dark mode — see ColumnAction.darkTailwindClasses. */
	darkTailwindClasses?: string;
}

export interface ShowColumn {
	key: string;
	label: string;
	type: ShowFieldType;
	// URL template for a `link` column — ":id" is replaced with the row's `id`
	// (like a table's `linkAddress`, §3.1). Rows must carry an `id`.
	link?: string;
	badge_colors?: Record<string, BadgePair>;
	// when type = 'money' — appended to the formatted amount (a column-level string)
	currency?: string;
	// when present, tapping the cell emits this event with the row's raw value
	// for `key` (§6.2), e.g. emit("priceClicked", row.total).
	emitName?: string;
	// when type = 'rating' — how many stars (default 5)
	max?: number;
	// `->onlineStatus($key)`: a presence dot before each cell, read from row[status_key]
	status_key?: string;
	status_labels?: Record<string, string>;
}

export interface ShowKeyValueSection {
	type: "key_value";
	title?: string;
	icon?: string;
	columns: number; // grid-width hint
	fields: ShowField[];
}

export interface ShowListItem {
	title?: string;
	subtitle?: string;
	icon?: string;
	fields?: ShowField[];
	actions?: ShowAction[];
}

export interface ShowListSection {
	type: "list";
	title?: string;
	icon?: string;
	emptyText?: string;
	items: ShowListItem[];
}

export interface ShowTableSection {
	type: "table";
	title?: string;
	icon?: string;
	emptyText?: string;
	columns: ShowColumn[];
	rows: Array<Record<string, unknown>>;
	actions?: ShowAction[];
	// Which column `key`s may be sorted (§6.2). OMITTED/undefined ⇒ every column
	// is sortable (the default); `[]` ⇒ sorting is off entirely. An `actions`
	// column is never sortable regardless of this list.
	sortableColumns?: string[];
	// Where to re-fetch sorted rows from. `null`/OMITTED (default) ⇒ sort the
	// already-embedded `rows` client-side. Set ⇒ clicking a sortable header GETs
	// this URL with `sort_column`/`sort_direction` query params and replaces
	// `rows` (and `columns`, if the response includes them) with the response.
	sort_url?: string | null;
}

// Response shape for a table section's `sort_url` fetch: `columns` is optional
// (omit it to just replace `rows` and keep the section's existing columns).
export interface ShowTableSortResponse {
	columns?: ShowColumn[];
	rows: Array<Record<string, unknown>>;
}

// A section the SERVER declares but the HOST renders — the show-page counterpart of
// the form's `type: "custom"` field (§2.13). The library renders nothing itself; it
// exposes a scoped `#custom-section` slot carrying the section object (with its
// `component` tag and any `componentProps`). The host drops in whatever component it
// likes, switching on `component`. Use it for domain-specific visualisations (charts,
// maps, timelines, …) that the library has no built-in for.
export interface ShowCustomSection {
	type: "custom";
	title?: string;
	icon?: string;
	component: string;
	componentProps?: Record<string, any>;
}

export type ShowSection = ShowKeyValueSection | ShowListSection | ShowTableSection | ShowCustomSection;

export interface ShowTab {
	key: string;
	label: string;
	icon?: string;
	count?: number;
	sections: ShowSection[];
}

export interface DynamicShow {
	title: string;
	subtitle?: string;
	// EITHER a Lucide name ("User") OR an image URL — the backend types this
	// `LucideIcons|string|null` and sends whichever it was given. Both render in
	// the same header avatar slot (§6).
	icon?: string;
	// A page backdrop: a hex colour or an image URL, same sources as `icon` (§6.7).
	// Validated before it reaches the style attribute; anything else is ignored.
	background?: string;
	// `->onlineStatus($value)`: a presence dot on the header avatar, or beside the
	// title when there is none (§6.1).
	status?: string;
	status_labels?: Record<string, string>;
	// Seconds: re-fetch the page on that interval while it is visible (§6.8) — for
	// a record whose state is still changing (a job running, a post publishing).
	// The server stops it by sending a page without it.
	refreshInterval?: number;
	actions?: ShowAction[];
	tabs: ShowTab[];
	/**
	 * A conventional bag for extra server data, when you'd rather keep the custom
	 * keys grouped than loose on the root.
	 */
	meta?: Record<string, any>;
	/**
	 * Anything else the backend attaches to the page. A show payload is whatever
	 * the server sends, and portals routinely bolt on domain-specific keys the
	 * library knows nothing about — rendered by the HOST, above or beside the
	 * standard chrome:
	 *
	 *   <p v-for="w in show.infectious_warning" :key="w.value"
	 *      :style="{ backgroundColor: w.badge.background_color }">{{ w.value }}</p>
	 *
	 * `any` rather than `unknown` on purpose: `unknown` type-checks the read but
	 * makes it unusable without a cast at every hop, which is the exact friction
	 * this removes. The declared keys above keep their real types.
	 */
	[key: string]: any;
}

// The `show` endpoint envelope.
export interface IDynamicShowResponse {
	show: DynamicShow;
}

export interface IDynamicShowState {
	isLoading: boolean;
	error: string | null;
}
