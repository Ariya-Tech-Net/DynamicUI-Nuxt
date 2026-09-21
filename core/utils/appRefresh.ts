// The "re-fetch this afterwards" flag a response can carry
// (NUXT_INTEGRATION.md §15).
//
// Some mutations change things that live OUTSIDE the screen that made them: an
// admin saving the theme has just changed the brand every page paints with. The
// response that says "saved" is the only moment the frontend can know, and
// without a flag the user sees the old logo until they happen to reload — which
// reads as the save not having worked.

/** What a response can ask the frontend to re-fetch. */
export type AppRefreshTarget = "platform" | "session" | "app";

const TARGETS: AppRefreshTarget[] = ["platform", "session", "app"];

/**
 * The refresh targets a response asked for, validated.
 *
 * Accepts a bare string (`"refresh": "platform"`) or a list
 * (`"refresh": ["platform", "session"]`) — the single-string form is what a
 * hand-written response is most likely to carry, and normalising the backend to
 * always send an array would make the common case read worse for no gain.
 *
 * VALIDATED against the known list rather than trusted: this is a JSON payload,
 * and the consequence of an unknown value is an app that either reloads when it
 * should not or silently does nothing. An unrecognised target is dropped, which
 * makes a newer backend asking for a target this build does not have a no-op
 * rather than a crash — the same rule `isDynamicPage()` follows.
 *
 * Returns an empty array for anything that is not a response object, so callers
 * can hand it a blob, a string, or null without checking first.
 */
export function refreshTargets(response: unknown): AppRefreshTarget[] {
	if (!response || typeof response !== "object") return [];

	const raw = (response as Record<string, unknown>).refresh;
	if (raw == null) return [];

	const list = Array.isArray(raw) ? raw : [raw];

	return list.filter((value): value is AppRefreshTarget =>
		typeof value === "string" && (TARGETS as string[]).includes(value),
	);
}

/** Whether a response asked for a given target. */
export function wantsRefresh(response: unknown, target: AppRefreshTarget): boolean {
	return refreshTargets(response).includes(target);
}
