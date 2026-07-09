import { ref, type InjectionKey } from "vue";
import type {
	DynamicShow,
	IDynamicShowResponse,
	IDynamicShowState,
	ShowAction,
} from "../types/DynamicShow";
import { useDynamicUi } from "../context";
import { extractLaravelErrors } from "../utils/extractLaravelErrors";

/**
 * Provided by DynamicShowComponent so any nested ShowActionButton can dispatch
 * its action without threading emits through every section/list/table.
 */
export const SHOW_ACTION: InjectionKey<(action: ShowAction) => void> =
	Symbol("dynamic-show-action");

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

	const fetchShowConfig = async (url: string): Promise<DynamicShow | null> => {
		lastUrl = url;
		state.value.isLoading = true;
		state.value.error = null;
		try {
			const response = (await http(url)) as IDynamicShowResponse;
			show.value = response.show;
			return response.show;
		} catch (error) {
			const errors = extractLaravelErrors(error);
			state.value.error = errors.general ?? "Failed to load page.";
			console.error("Error fetching show config:", error);
			return null;
		} finally {
			state.value.isLoading = false;
		}
	};

	/** Re-fetch the last loaded page (e.g. after an action mutates the resource). */
	const refresh = (): Promise<DynamicShow | null> =>
		lastUrl ? fetchShowConfig(lastUrl) : Promise.resolve(null);

	return { show, state, fetchShowConfig, refresh };
};
