import { getCurrentInstance, provide, ref, type InjectionKey } from "vue";
import type {
	DynamicShow,
	IDynamicShowResponse,
	IDynamicShowState,
	ShowAction,
} from "../types/DynamicShow";
import { useDynamicUi } from "../context";
import { extractLaravelErrors } from "../utils/extractLaravelErrors";
import { quietly } from "../utils/loadingBar";

/**
 * Provided by DynamicShowComponent so any nested ShowActionButton can dispatch
 * its action without threading emits through every section/list/table.
 */
export const SHOW_ACTION: InjectionKey<(action: ShowAction) => void> =
	Symbol("dynamic-show-action");

/**
 * Published by {@link useDynamicShow} so the DynamicShowComponent rendered below
 * it can re-fetch THIS page after an action changed the record — without every
 * host page having to wire `@refresh` by hand.
 *
 * `Symbol.for`, not `Symbol()`, for the same reason as `DYNAMIC_UI_KEY` (see
 * context.ts): this key is provided from the HOST (which imports the composable
 * by its bare specifier, i.e. Vite's pre-bundled chunk) and injected inside the
 * package (whose `.vue` files import this module relatively, as source). Those
 * are two module instances in a dev server, so a plain Symbol would hand each
 * side its own key and the injection would silently miss.
 */
export const SHOW_REFRESH: InjectionKey<() => Promise<DynamicShow | null>> =
	Symbol.for("dynamic-show-refresh");

/**
 * Fetches and holds a read-only `DynamicShow` detail page (doc §6).
 *
 *   const { show, state, fetchShowConfig } = useDynamicShow()
 *   onMounted(() => fetchShowConfig(apis.customers.show.replace(':id', id)))
 *   // <DynamicShowComponent :show="show" :loading="state.isLoading" @refresh="..." />
 */
export const useDynamicShow = () => {
	const { http } = useDynamicUi();
	const show = ref<DynamicShow | null>(null);
	const state = ref<IDynamicShowState>({ isLoading: true, error: null });
	let lastUrl = "";

	const fetchShowConfig = async (url: string, quiet = false): Promise<DynamicShow | null> => {
		lastUrl = url;
		// Quiet (refresh() of a page already shown): keep it on screen, no spinner.
		if (!quiet) {
			state.value.isLoading = true;
			state.value.error = null;
		}
		try {
			const response = (await (quiet ? quietly(() => http(url)) : http(url))) as IDynamicShowResponse;
			show.value = response.show;
			return response.show;
		} catch (error) {
			if (quiet) {
				console.warn("Show page refresh failed; keeping the page shown:", error);
				return show.value;
			}
			const errors = extractLaravelErrors(error);
			state.value.error = errors.general ?? "Failed to load page.";
			console.error("Error fetching show config:", error);
			return null;
		} finally {
			state.value.isLoading = false;
		}
	};

	/**
	 * Re-fetch the last loaded page (after an action, or a live refresh) — quietly
	 * when one is on screen: the data is swapped in, the page never blanks.
	 */
	const refresh = (): Promise<DynamicShow | null> =>
		lastUrl ? fetchShowConfig(lastUrl, show.value !== null) : Promise.resolve(null);

	// Hand `refresh` down to the DynamicShowComponent the host renders, so an
	// action the LIBRARY performs (a method link, an action form) pulls fresh data
	// on its own. Guarded: a composable may legally be called outside setup(),
	// where provide() would only log a warning.
	if (getCurrentInstance()) {
		provide(SHOW_REFRESH, refresh);
	}

	return { show, state, fetchShowConfig, refresh };
};
