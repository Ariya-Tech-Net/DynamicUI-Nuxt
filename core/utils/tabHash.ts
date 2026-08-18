// The open tab of a show page (NUXT_INTEGRATION.md §6) and of a tabbed form (§7)
// lives in the URL hash — `/patients/9/show#records`. Keeping it there is what
// makes two things work:
//
//   • a reload lands back on the tab the user was reading/editing, and
//   • an action that navigates AWAY carries the tab key with it, so the show
//     page's "Edit" button goes `…/show#records` → `…/edit#records` and the edit
//     form opens the SAME tab instead of dropping the user on tab #1.
//
// A key the destination doesn't have is harmless: both renderers fall back to
// their first tab, so forwarding the hash can never land on a missing tab.

/** The tab key currently in the URL hash ("" when there is none / on the server). */
export function readTabHash(): string {
	if (typeof window === "undefined") {
		return "";
	}
	try {
		return decodeURIComponent(window.location.hash.replace(/^#/, ""));
	}
	catch {
		// A malformed percent-escape in a hand-edited URL must not throw.
		return window.location.hash.replace(/^#/, "");
	}
}

/**
 * Put `key` in the URL hash. `replaceState`, not a router push: switching tabs
 * is not a navigation, and one history entry per tab click would make the
 * browser's Back button feel broken.
 */
export function writeTabHash(key: string | null | undefined): void {
	if (typeof window === "undefined" || !key) {
		return;
	}
	window.history.replaceState(
		window.history.state,
		"",
		`#${encodeURIComponent(key)}`,
	);
}

/**
 * Which tab to open on load: the one named in the hash when it exists, else the
 * first one. Returns null for an empty tab list.
 */
export function initialTabKey<T extends { key: string }>(
	tabs: T[] | null | undefined,
): string | null {
	const list = tabs ?? [];
	const wanted = readTabHash();
	return list.find((t) => t.key === wanted)?.key ?? list[0]?.key ?? null;
}

/**
 * Forward the current tab key onto an internal link, so the destination opens
 * the tab the user is on. A link that already carries its own hash is returned
 * untouched — an explicit target always wins over the ambient one.
 */
export function withTabHash(link: string): string {
	const key = readTabHash();
	if (!key || !link || link.includes("#")) {
		return link;
	}
	return `${link}#${encodeURIComponent(key)}`;
}
