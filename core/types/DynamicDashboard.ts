// Types for server-composed dashboards — the `DynamicDashboard` contract.
// See NUXT_INTEGRATION.md §12.
//
// The one screen every panel has, and the one screen every panel used to
// hand-write. A dashboard is not a table, a form or a detail page, so before this
// it fell outside the contract entirely: each host built its own page, its own
// chart components and its own response shape, and none of it was reusable by the
// next app. This makes it the same kind of object as the rest — the backend
// describes it, one component renders it, and adding a chart is a backend change.
//
// Everything below is drawn with plain SVG and CSS. There is no charting
// dependency, which is why `ChartKind` is a CLOSED union: a backend can only ask
// for a shape the panel can actually draw, instead of naming one and having the
// widget silently disappear.

import type { ShowTableSection } from "./DynamicShow";

// ---------------------------------------------------------------------------
// Stat cards
// ---------------------------------------------------------------------------

/** The accent hues a stat tile can take — the `BadgeColor` names the backend sends. */
export type DashboardAccent =
	| "gray"
	| "red"
	| "orange"
	| "amber"
	| "yellow"
	| "lime"
	| "green"
	| "emerald"
	| "teal"
	| "cyan"
	| "blue"
	| "indigo"
	| "violet"
	| "purple"
	| "pink"
	| "rose";

export interface DashboardStat {
	/** Stable identifier — the `v-for` key, and what a host matches on. */
	key: string;
	label: string;
	/**
	 * A number the frontend localises, OR a string the SERVER already formatted.
	 *
	 * The split is deliberate: a count should be localised by whoever knows the
	 * user's locale, but a currency total in the tenant's own format, or "1.2k",
	 * has to survive as the string it already is. Sending a string turns off this
	 * side's number formatting for that card — which is the point.
	 */
	value: number | string;
	/** A Lucide name or an image URL — the §6.0 rules, resolved by `LucideIcon`. */
	icon?: string;
	color?: DashboardAccent;
	/** SIGNED % change vs the previous period; the sign drives the up/down style. */
	trend?: number;
	trendLabel?: string;
	/** Small trend buckets, drawn as a mini area chart across the tile's foot. */
	sparkline?: number[];
	/** Makes the whole tile a link. */
	link?: string;
	prefix?: string;
	suffix?: string;
}

// ---------------------------------------------------------------------------
// Charts
// ---------------------------------------------------------------------------

export type ChartKind =
	| "line"
	| "area"
	| "bar"
	| "stacked_bar"
	| "horizontal_bar"
	| "donut"
	| "pie"
	| "radial";

/** One plotted line/bar set. `data` is POSITIONAL against the widget's `labels`. */
export interface ChartSeries {
	name: string;
	/** A null is a GAP, not a zero — the honest rendering of "no data yet". */
	data: (number | null)[];
	/** A hex colour; anything else is dropped and the palette assigns one. */
	color?: string;
	dashed?: boolean;
}

/** One wedge of a donut / pie / radial. Carries its own label; has no x position. */
export interface ChartSlice {
	label: string;
	value: number;
	color?: string;
	link?: string;
}

// ---------------------------------------------------------------------------
// Widgets
// ---------------------------------------------------------------------------

/**
 * How much of the 12-column grid a widget takes on a LARGE screen.
 *
 * Normally a FRACTION, because the grid is 12 columns on desktop, 6 on tablet
 * and 1 on mobile — a fraction is the one description that survives all three,
 * where a column count is a desktop measurement the other breakpoints have to
 * reinterpret.
 *
 * A raw count of 1-12 is accepted too, for the splits six fractions cannot
 * express (a 5/7 row, three 4s under a 12). The renderer derives the tablet span
 * from it by halving, which is the reinterpretation the fractions avoid — so
 * prefer a fraction unless the count genuinely is what you mean.
 */
export type WidgetWidthName =
	| "quarter"
	| "third"
	| "half"
	| "two_thirds"
	| "three_quarters"
	| "full";

export type WidgetWidth = WidgetWidthName | number;

/** The card frame every widget shares, whatever its type. */
export interface DashboardWidgetBase {
	title?: string;
	subtitle?: string;
	/** A Lucide name or an image URL (§6.0). */
	icon?: string;
	/** Absent ⇒ `"full"`. */
	width?: WidgetWidth;
	/** A "view all" link in the card header. */
	link?: string;
	linkLabel?: string;
	meta?: Record<string, any>;
}

export interface DashboardChartWidget extends DashboardWidgetBase {
	type: "chart";
	chart: ChartKind;
	/** Cartesian charts: the shared x labels. */
	labels?: string[];
	/** Cartesian charts: one entry per plotted set. */
	series?: ChartSeries[];
	/** donut / pie / radial only. */
	slices?: ChartSlice[];
	valuePrefix?: string;
	valueSuffix?: string;
	/** Plot height in px. The width is the grid's; only the height is a choice. */
	height?: number;
	showLegend?: boolean;
	showGrid?: boolean;
	/** donut / pie: the caption under the total in the middle. */
	centerLabel?: string;
}

export interface DashboardListItem {
	label: string;
	/** What the BAR measures. `display` is what gets printed, when it differs. */
	value: number;
	display?: string;
	description?: string;
	icon?: string;
	color?: string;
	link?: string;
}

export interface DashboardListWidget extends DashboardWidgetBase {
	type: "list";
	items: DashboardListItem[];
	/** A fixed bar denominator. Absent ⇒ the largest item's value. */
	max?: number;
}

export interface DashboardTableWidget extends DashboardWidgetBase {
	type: "table";
	/**
	 * A show page's table section, verbatim (§6.2).
	 *
	 * Not a new table dialect — the same payload, rendered by the same component,
	 * so badge columns, money columns, image cells, row tints, actions columns and
	 * remote sorting work here on day one and cannot drift from how they behave on
	 * a show page.
	 */
	section: ShowTableSection;
}

export interface DashboardHtmlWidget extends DashboardWidgetBase {
	type: "html";
	/** SANITIZED by `sanitizeHtml()` before it reaches `v-html`, as §10 markup is. */
	html: string;
}

/** A row of the calendar grid — a doctor, a room, a vehicle. */
export interface CalendarResource {
	id: number | string;
	name: string;
	/** A hex accent. Keep it STABLE across polls, or the same row changes identity. */
	color?: string;
	hint?: string;
	avatar?: string;
	link?: string;
}

/** A RECURRING weekly window, matched to a column by `dayOfWeek` (0 = Sunday). */
export interface CalendarAvailability {
	resourceId: number | string;
	dayOfWeek: number;
	/** "HH:MM", 24-hour. */
	startTime: string;
	endTime: string;
}

/** A one-off booking, placed by its `date` — which must be one of `days`. */
export interface CalendarEvent {
	resourceId: number | string;
	/** ISO "YYYY-MM-DD". */
	date: string;
	startTime: string;
	endTime?: string;
	title: string;
	description?: string;
	status?: string;
	/** A `BadgeColor` name. */
	statusColor?: DashboardAccent;
	color?: string;
	link?: string;
}

export interface DashboardCalendarWidget extends DashboardWidgetBase {
	type: "calendar";
	/** The ISO dates rendered as columns, in order. */
	days: string[];
	resources: CalendarResource[];
	availability: CalendarAvailability[];
	events: CalendarEvent[];
}

export type DashboardWidget =
	| DashboardChartWidget
	| DashboardListWidget
	| DashboardTableWidget
	| DashboardHtmlWidget
	| DashboardCalendarWidget;

// ---------------------------------------------------------------------------
// The dashboard itself
// ---------------------------------------------------------------------------

export interface DynamicDashboard {
	title?: string;
	description?: string;
	/** A personal line under the title ("Welcome back, Sara"). */
	greeting?: string;
	icon?: string;
	stats: DashboardStat[];
	widgets: DashboardWidget[];
	/**
	 * Seconds between automatic refreshes. Absent or 0 ⇒ no polling.
	 *
	 * Polling PAUSES while the tab is hidden and fires once the moment it regains
	 * focus, so a dashboard left open overnight costs nothing and is current the
	 * second it is looked at again — rather than showing yesterday until the next
	 * tick, which is the failure mode of a bare `setInterval`.
	 */
	refreshInterval?: number;
	/**
	 * Where a refresh re-requests from. Absent ⇒ re-resolve the page itself, which
	 * is what a §10 dashboard wants: the descriptor carries the figures.
	 */
	dataUrl?: string;
	meta?: Record<string, any>;
}

/** The envelope, for a host that routes its own dashboard page. */
export interface IDynamicDashboardResponse {
	dashboard: DynamicDashboard;
}

const WIDGET_TYPES = ["chart", "list", "table", "html", "calendar"] as const;

/**
 * Whether a value is a widget this frontend version can draw.
 *
 * Checked rather than assumed, for the same reason `isDynamicPage()` checks: a
 * newer backend sending a widget type this build does not have is a normal
 * deployment state, and skipping that one card is a far better answer than a
 * dashboard that throws on the way up.
 */
export function isDashboardWidget(value: unknown): value is DashboardWidget {
	if (!value || typeof value !== "object") return false;
	const type = (value as DashboardWidget).type;
	return typeof type === "string" && (WIDGET_TYPES as readonly string[]).includes(type);
}
