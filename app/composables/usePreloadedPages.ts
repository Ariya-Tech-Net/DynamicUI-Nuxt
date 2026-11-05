import { useState } from "#app";
import { isDynamicPage } from "@ariyatech/dynamic-ui";
import type { DynamicPageDescriptor } from "@ariyatech/dynamic-ui";

/**
 * Page descriptors that arrived on the sidebar (NUXT_INTEGRATION.md §9.6), so the
 * catch-all route can render a sidebar link without a `dynamic-page` request.
 *
 * `<DuiSidebar>` registers them and `DynamicPageRoute` reads them. A miss is always
 * safe: the route just asks the API, as it does for any page.
 *
 * `useState` rather than module scope: on the server a module variable is shared by
 * every request, so one admin's descriptors would be served to the next visitor.
 */
interface PreloadedPages {
	/** A descriptor's title is translated, so it only holds for the language it came in. */
	locale: string;
	pages: Record<string, DynamicPageDescriptor>;
}

interface PreloadableNavItem {
	to?: string;
	page?: unknown;
	children?: PreloadableNavItem[];
}

/** The path alone, as the route compares it: a link can be absolute or end in a slash. */
function pathOf(to: string): string {
	const path = to.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, "").split(/[?#]/)[0] ?? "";
	return `/${path.replace(/^\/+|\/+$/g, "")}`;
}

function collect(items: PreloadableNavItem[], into: Record<string, DynamicPageDescriptor>): void {
	for (const item of items) {
		// Validated: an unknown type from a newer backend falls back to asking the API.
		if (item.to && isDynamicPage(item.page)) into[pathOf(item.to)] = item.page;
		if (item.children?.length) collect(item.children, into);
	}
}

export const usePreloadedPages = () => {
	const state = useState<PreloadedPages>("dui-preloaded-pages", () => ({ locale: "", pages: {} }));

	return {
		/**
		 * REPLACES what was there rather than merging: the nav is the permission set, so
		 * after a logout or a role change the old user's links must not linger.
		 */
		register(nav: PreloadableNavItem[], locale = ""): void {
			const pages: Record<string, DynamicPageDescriptor> = {};
			collect(nav, pages);
			state.value = { locale, pages };
		},

		find(path: string, locale = ""): DynamicPageDescriptor | null {
			if (state.value.locale !== locale) return null;
			return state.value.pages[pathOf(path)] ?? null;
		},
	};
};
