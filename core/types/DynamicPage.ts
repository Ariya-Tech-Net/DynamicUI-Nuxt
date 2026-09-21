// Types for server-resolved pages — the `DynamicPage` contract.
// See NUXT_INTEGRATION.md §10.
//
// A dynamic page inverts who decides what a URL renders. Normally the HOST owns
// that: a `pages/products/index.vue` that knows to fetch `table_data`, a
// `pages/products/[id].vue` that knows to fetch a `show`. But the schema already
// describes the entire screen — the page file's only contribution is *which*
// endpoint to call, which is exactly the thing the backend already knows.
//
// So a dynamic page asks instead: the frontend sends the URL it was asked to
// render, and the server answers with one of these descriptors (or a 404). Adding
// a screen becomes a backend-only change — no new page file, no redeploy.
//
// `schema` is NOT a new dialect. It is byte-for-byte the payload that type already
// has: `table` carries what `indexTableData` returns under `table_data`, `show`
// carries what `show` returns under `show`, and so on. That is what keeps one
// renderer for both entry points — a resource works the same whether the host
// routed to it explicitly or the server resolved it.

import type { IDynamicFormData, ITabbedForm } from "./IDynamicForm";
import type { DynamicShow } from "./DynamicShow";
import type { DynamicTable } from "./SearchableTable";
import type { DynamicTree } from "./DynamicTree";
import type { DynamicDashboard } from "./DynamicDashboard";

export type DynamicPageType =
	| "form"
	| "tabbed_form"
	| "show"
	| "table"
	| "cards"
	| "tree"
	| "dashboard"
	| "html";

/** Fields every descriptor carries, whatever its type. */
interface DynamicPageBase {
	/**
	 * Page heading. Optional, and only used by the types that don't already carry
	 * their own chrome — a `show`/`form`/`tabbed_form` schema has a title of its
	 * own, so this is ignored there rather than rendered twice.
	 */
	title?: string;
	/** Sub-heading under `title` (table/cards/html header). */
	description?: string;
	/** A Lucide name OR an image URL — the §6.0 rules, resolved by `LucideIcon`. */
	icon?: string;
	/**
	 * A backdrop for the page: a hex colour or an image URL (§2.16 rules).
	 * Validated by `backgroundStyle()` before it reaches the style attribute.
	 */
	background?: string;
	/**
	 * Which layout the page renders inside — `"admin"`, `"customer"`, … .
	 *
	 * Server-driven on purpose. The route that resolves these URLs is registered
	 * ONCE, so a layout baked into it would be the same for every page it ever
	 * renders — and the whole point is that one route serves an admin table and a
	 * customer detail page alike. The backend is the only side that knows which a
	 * given URL is, so it says.
	 *
	 * Absent ⇒ the route's own fallback layout applies.
	 */
	layout?: string;
	/** A conventional bag for extra server data, kept off the root. */
	meta?: Record<string, any>;
}

/**
 * Shared by the types that render ROWS (table, cards, tree). The schema describes
 * the columns; these two say where the rows themselves come from, which is the one
 * thing a §3/§8 schema has never carried — a host page used to supply it by
 * knowing its own resource.
 */
interface DynamicPageRowSource {
	/** Where the rows are fetched from (the resource's `index` endpoint). */
	dataUrl: string;
	/**
	 * Response key holding the rows, e.g. `"products"` for
	 * `{ products: { data: [...] } }`. Optional — `extractRows()` falls back to
	 * finding the paginated collection on its own.
	 */
	dataKey?: string;
	/**
	 * Where the SCHEMA is fetched from (`indexTableData` / `tree-data`), when the
	 * descriptor doesn't carry it inline.
	 *
	 * A resource already has two endpoints — `index-data` for the columns and
	 * `index` for the rows — and both belong to the backend. So a resolver has two
	 * ways to answer, and which is better depends on the resource:
	 *
	 *   • inline `schema`  — one round trip, and the schema can depend on the
	 *     request (a per-tenant column set, a role-filtered action list).
	 *   • `schemaUrl`      — the resolver hands over the URL it already has, so it
	 *     never builds a table it might not need, and the response stays small.
	 *
	 * Exactly one is required. `schema` wins when a payload carries both.
	 */
	schemaUrl?: string;
}

export interface DynamicFormPage extends DynamicPageBase {
	type: "form";
	schema: IDynamicFormData;
}

export interface DynamicTabbedFormPage extends DynamicPageBase {
	type: "tabbed_form";
	schema: ITabbedForm;
}

export interface DynamicShowPage extends DynamicPageBase {
	type: "show";
	schema: DynamicShow;
}

export interface DynamicTablePage extends DynamicPageBase, DynamicPageRowSource {
	// `cards` is the SAME schema rendered by DynamicCardGrid instead of BaseTable —
	// they are prop-for-prop identical (§3.4), so this is one branch, not two. A
	// `table` whose schema sets `enableCards` can still toggle at runtime.
	type: "table" | "cards";
	/** Inline, or fetched from `schemaUrl` when absent. */
	schema?: DynamicTable;
}

export interface DynamicTreePage extends DynamicPageBase, DynamicPageRowSource {
	type: "tree";
	/** Inline, or fetched from `schemaUrl` when absent. */
	schema?: DynamicTree;
}

export interface DynamicDashboardPage extends DynamicPageBase {
	type: "dashboard";
	/**
	 * The §12 dashboard. It carries its own title, greeting and icon, so the
	 * page-level chrome above is ignored for this type rather than drawn a second
	 * time over the dashboard's own header — the same rule `form` and `show`
	 * follow.
	 */
	schema: DynamicDashboard;
}

export interface DynamicHtmlPage extends DynamicPageBase {
	type: "html";
	/**
	 * Server-supplied markup. SANITIZED by `sanitizeHtml()` before it reaches
	 * `v-html` — this is a JSON payload a client can put anything into, so it gets
	 * the same treatment as a `background` or an `icon` rather than being trusted.
	 */
	html: string;
}

export type DynamicPageDescriptor =
	| DynamicFormPage
	| DynamicTabbedFormPage
	| DynamicShowPage
	| DynamicTablePage
	| DynamicTreePage
	| DynamicDashboardPage
	| DynamicHtmlPage;

/**
 * The resolve endpoint's envelope. `page: null` is a legitimate "no such page" —
 * the 200-shaped alternative to answering HTTP 404, supported because plenty of
 * API stacks would rather not emit a 404 from a resolver endpoint.
 */
export interface IDynamicPageResponse {
	page: DynamicPageDescriptor | null;
}

/** What the resolver composable exposes while a page loads. */
export interface IDynamicPageState {
	isLoading: boolean;
	/** The server said this URL has no page — render the host's 404, not an error. */
	notFound: boolean;
	/** A real failure (500, network, malformed payload) — NOT the same as notFound. */
	error: string | null;
	/**
	 * The HTTP status the failed resolve came back with, or null when the request
	 * never produced one (a network error, a malformed payload, an adapter that
	 * throws something statusless).
	 *
	 * Kept SEPARATE from `error` because the caller has to answer with it: a 401 or
	 * a 403 is the host's auth middleware to act on, and reporting it as the generic
	 * "the backend is unreachable" status hides the one fact that would have told
	 * the host to send the user to /login.
	 */
	status: number | null;
}

const PAGE_TYPES: DynamicPageType[] = [
	"form",
	"tabbed_form",
	"show",
	"table",
	"cards",
	"tree",
	"dashboard",
	"html",
];

/**
 * Whether a value is a usable page descriptor.
 *
 * Checked rather than assumed because an unknown `type` must degrade to "no page"
 * (⇒ the host's 404) instead of rendering an empty shell: a newer backend sending
 * a type this frontend version doesn't have is a normal deployment state, and a
 * blank screen is a far worse answer to it than a 404.
 */
export function isDynamicPage(value: unknown): value is DynamicPageDescriptor {
	if (!value || typeof value !== "object") return false;
	const type = (value as DynamicPageDescriptor).type;
	return typeof type === "string" && PAGE_TYPES.includes(type as DynamicPageType);
}

/** Whether this descriptor renders rows, i.e. carries a `dataUrl` (§10). */
export function isRowSourcePage(
	page: DynamicPageDescriptor,
): page is DynamicTablePage | DynamicTreePage {
	return page.type === "table" || page.type === "cards" || page.type === "tree";
}
