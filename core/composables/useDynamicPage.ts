import { ref } from "vue";
import type {
	DynamicPageDescriptor,
	IDynamicPageResponse,
	IDynamicPageState,
} from "../types/DynamicPage";
import { isDynamicPage } from "../types/DynamicPage";
import { useDynamicUi } from "../context";
import { extractLaravelErrors } from "../utils/extractLaravelErrors";
import { quietly } from "../utils/loadingBar";

/**
 * Extra query parameters sent alongside the path, so a resolver can answer
 * differently for the same route — the active locale, a `?tab=` the page needs to
 * see, a tenant id.
 */
export type DynamicPageQuery = Record<string, any>;

/**
 * The status code of a failed request, whatever adapter threw it.
 *
 * The host supplies the HTTP adapter (see context.ts), so this can be an ofetch
 * FetchError, an axios error or an XHR wrapper's own object — and they disagree on
 * where the status lives. Reading all three spellings is the difference between a
 * missing page rendering the host's 404 and it rendering "something went wrong".
 */
function statusOf(error: any): number | null {
	const status =
		error?.response?.status ??
		error?.status ??
		error?.statusCode ??
		error?.data?.status;
	return typeof status === "number" ? status : null;
}

/**
 * Resolves a URL to a server-described page (NUXT_INTEGRATION.md §10).
 *
 *   const page = useDynamicPage()
 *   await page.resolvePage('/api/dynamic-page', '/products/42')
 *   // page.state.value.notFound ⇒ let the host render its 404
 *   // <DynamicPageComponent :page="page.page.value" />
 *
 * Framework-agnostic, like everything else under core/: it takes the resolve URL
 * as an argument rather than reading a Nuxt runtime config. The layer's route
 * component supplies it from `runtimeConfig.public.dynamicUi.pageResolveUrl`.
 */
export const useDynamicPage = () => {
	const { http } = useDynamicUi();

	const page = ref<DynamicPageDescriptor | null>(null);
	const state = ref<IDynamicPageState>({
		isLoading: true,
		notFound: false,
		error: null,
		status: null,
	});

	let lastResolveUrl = "";
	let lastPath = "";
	let lastQuery: DynamicPageQuery = {};

	/**
	 * Ask the server what to render at `path`.
	 *
	 * Returns the descriptor, or null when there is no page there. A null return
	 * is NOT necessarily a 404 — check `state.notFound` to tell "the server says
	 * this doesn't exist" (render the host's 404) from "the request failed"
	 * (render an error). Collapsing the two would let a backend outage look like a
	 * site-wide set of missing pages.
	 */
	const resolvePage = async (
		resolveUrl: string,
		path: string,
		query: DynamicPageQuery = {},
		quiet = false,
	): Promise<DynamicPageDescriptor | null> => {
		lastResolveUrl = resolveUrl;
		lastPath = path;
		lastQuery = query;

		// A QUIET resolve (reload() of a page already on screen — a live refresh
		// every few seconds, or the re-fetch after an action) keeps the page shown
		// and swaps the new descriptor in when it arrives: no spinner, no flash.
		if (!quiet) {
			state.value.isLoading = true;
			state.value.notFound = false;
			state.value.error = null;
			state.value.status = null;
		}

		try {
			const ask = () => http(resolveUrl, { query: { path, ...query } });
			const response = (await (quiet ? quietly(ask) : ask())) as IDynamicPageResponse;

			const resolved = response?.page;

			// `{ page: null }` is the 200-shaped 404 (§10). An unrecognised `type`
			// lands here too, via isDynamicPage: a newer backend sending a page type
			// this frontend doesn't know is an ordinary deployment state, and a 404 is
			// a much better answer to it than an empty shell.
			if (!resolved || !isDynamicPage(resolved)) {
				page.value = null;
				state.value.notFound = true;
				return null;
			}

			page.value = resolved;
			return resolved;
		} catch (error) {
			const status = statusOf(error);
			state.value.status = status;

			if (status === 404) {
				page.value = null;
				state.value.notFound = true;
				return null;
			}

			// A quiet refresh that failed (a dropped connection mid-poll) leaves the
			// page it had on screen; the next refresh tries again.
			if (quiet) {
				console.warn("Dynamic page refresh failed; keeping the page shown:", error);
				return page.value;
			}

			const errors = extractLaravelErrors(error);
			state.value.error = errors.general ?? "Failed to load page.";
			page.value = null;
			console.error("Error resolving dynamic page:", error);
			return null;
		} finally {
			state.value.isLoading = false;
		}
	};

	/**
	 * Show a descriptor already in hand (§9.6: one that came with the sidebar), without
	 * a request. Takes what a resolve would have, so `reload()` can still ask the server.
	 */
	const showPage = (
		descriptor: DynamicPageDescriptor,
		resolveUrl: string,
		path: string,
		query: DynamicPageQuery = {},
	): DynamicPageDescriptor => {
		lastResolveUrl = resolveUrl;
		lastPath = path;
		lastQuery = query;

		state.value = { isLoading: false, notFound: false, error: null, status: null };
		page.value = descriptor;

		return descriptor;
	};

	/**
	 * Re-resolve the page last loaded — after an action mutated the record it
	 * shows. This is what gets handed to DynamicShowComponent through SHOW_REFRESH,
	 * so a show page's own actions refresh the whole descriptor and not just part
	 * of it: the action may well have changed the page's title or its buttons too.
	 * With a page on screen it is quiet: no loading state, the page stays until the
	 * new one replaces it.
	 */
	const reload = (): Promise<DynamicPageDescriptor | null> =>
		lastResolveUrl
			? resolvePage(lastResolveUrl, lastPath, lastQuery, page.value !== null)
			: Promise.resolve(null);

	return { page, state, resolvePage, showPage, reload };
};
