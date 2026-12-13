import type { ColumnAction, TableColumn } from "../types/SearchableTable";

// Cell helpers shared by every schema-driven renderer: table rows, cards and tree
// nodes all dispatch on the same `display_type` contract (NUXT_INTEGRATION.md §3.1),
// so the logic lives here once rather than being re-derived per view.

/**
 * True for URLs the browser should own (new tab) rather than the SPA router:
 * special protocols, and http(s) URLs whose origin differs from the app's.
 * Relative paths are always internal.
 */
export function isExternalLink(url: string): boolean {
	if (!url) {
		return false;
	}

	if (/^(mailto:|tel:|ftp:)/.test(url)) {
		return true;
	}

	if (/^https?:/.test(url)) {
		try {
			return new URL(url).origin !== window.location.origin;
		}
		catch {
			return false;
		}
	}

	return false;
}

/**
 * Strip the app's own origin off an absolute link so `navigate()` gets a path
 * rather than a full URL. Already-relative links pass through untouched.
 */
export function toInternalPath(link: string): string {
	try {
		const url = new URL(link);
		if (url.origin === window.location.origin) {
			return url.pathname + url.search + url.hash;
		}
	}
	catch {
		// already a relative path
	}
	return link;
}

// An action cell can arrive in three shapes from the API:
//   • an array of actions       → use as-is
//   • a single action object    → wrap in an array
//   • an object/map keyed by id → take its values (a Laravel associative array
//                                 serialises to {} not [])
// Normalise all of them so every renderer iterates uniformly.
const ACTION_KEYS = ["link", "emitName", "iconName", "label", "tailwindClasses", "darkTailwindClasses"] as const;

const isColumnAction = (v: any): v is ColumnAction =>
	!!v && typeof v === "object" && ACTION_KEYS.some((k) => k in v);

export function getActions(
	value: ColumnAction | ColumnAction[] | Record<string, ColumnAction> | null | undefined,
): ColumnAction[] {
	if (value == null) {
		return [];
	}
	if (Array.isArray(value)) {
		return value;
	}
	// A scalar (plain text / number / boolean) is never an action collection.
	// Guard it BEFORE the Object.values() fallback: `Object.values("Homs")` yields
	// ['H','o','m','s'], and every single-char string still carries the legacy
	// `String.prototype.link` method — so a downstream `a.link != null` check would
	// misread ordinary text as action-shaped and blank the cell.
	if (typeof value !== "object") {
		return [];
	}
	if (isColumnAction(value)) {
		return [value];
	}
	return Object.values(value);
}

/**
 * A text cell may contain literal <br> tags from the API. Split on them and let
 * the template emit real <br> elements between the escaped parts — that renders
 * the line breaks without v-html, so arbitrary markup can't be injected.
 */
export function brParts(value: any): string[] {
	return String(value ?? "").split(/<br\s*\/?>/gi);
}

/**
 * Badge colours: prefer the per-value pair, else the column default
 * (NUXT_INTEGRATION.md §3.1.1). Returns an inline-style object.
 */
export function badgeStyle(column: TableColumn, value: any): Record<string, string> {
	const pair = column.badge_colors?.[String(value)] ?? column.badge;
	return pair ? { backgroundColor: pair.background_color, color: pair.text_color } : {};
}

/**
 * Build a cell link from a `linkAddress` template by replacing every `:field`
 * token with that row's value, URL-encoded — `:id` → row id, `:patient_id` →
 * row.patient_id — so a cell can link to a RELATED entity. Returns null when any
 * referenced field is missing, so the caller renders plain text rather than a
 * broken link (NUXT_INTEGRATION.md §3.1).
 */
export function buildRowLink(template: string, row: Record<string, any>): string | null {
	let ok = true;
	const url = template.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_match, key: string) => {
		const val = row[key];
		if (val === null || val === undefined || val === "") {
			ok = false;
			return "";
		}
		return encodeURIComponent(String(val));
	});
	return ok ? url : null;
}

/** The `linkAddress` key, falling back to the legacy `link_address` payload. */
export function linkTemplate(column: TableColumn): string | null | undefined {
	return column.linkAddress ?? column.link_address;
}

/**
 * A table/card cell's text cut to the column's `max_chars` (default 50) with "…".
 * Counted in characters, not UTF-16 units, so Arabic and emoji never split mid-letter.
 * Returns the text unchanged when it fits, or when the column sets 0 (never cut).
 */
export const DEFAULT_MAX_CHARS = 50;

export function clipText(text: string, maxChars?: number | null): string {
    const max = maxChars ?? DEFAULT_MAX_CHARS;
    if (!max || !text) {
        return text;
    }
    const chars = Array.from(text);
    return chars.length > max ? chars.slice(0, max - 1).join("").trimEnd() + "…" : text;
}
