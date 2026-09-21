import { inject, type App, type InjectionKey, type Plugin } from "vue";

/**
 * Options accepted by the injected HTTP adapter. The library only ever calls
 * full/relative URLs it is handed (form `submitLink`, `deleteLink`, select
 * `search_url`, export url) — it never needs the host's endpoint catalogue.
 */
export interface DynamicUiHttpOptions {
	method?: string;
	body?: any;
	query?: Record<string, any>;
	headers?: Record<string, string>;
	responseType?: "json" | "blob";
	/** e.g. "application/json" | "multipart/form-data" */
	contentType?: string;
	/**
	 * Reports 0-100 as the request body uploads. Only meaningful for a
	 * multipart request — a host adapter that can't track bytes (e.g. one
	 * built on `fetch`/`ofetch`) is free to ignore it; the caller still works,
	 * it just won't see progress ticks.
	 */
	onUploadProgress?: (percent: number) => void;
}

export type DynamicUiHttp = <T = any>(
	url: string,
	options?: DynamicUiHttpOptions,
) => Promise<T>;

export interface DynamicUiNotifier {
	success?: (message: string) => void;
	error?: (message: string) => void;
}

/**
 * Public, non-secret configuration the components read. The host supplies it so
 * the library never reaches into a framework's config store (Nuxt's
 * `useRuntimeConfig`, Vite's `import.meta.env`, …) — doing so would pin `core/`
 * to one framework. The Nuxt layer fills this from `runtimeConfig.public`.
 */
export interface DynamicUiConfig {
	/** Google Maps JS API key. Absent/empty → MapPicker/MapView report "not configured". */
	googleMapsApiKey?: string;
	/** Default map centre, as a "lat,lng" string. */
	mapQuery?: string;
	/** Forces AppSplash to render the ariya-tech logo, ignoring its `logo` prop. */
	forceAriyaLogo?: boolean;
	/**
	 * BCP-47 tag for number formatting — `"ar"`, `"en-GB"`.
	 *
	 * Supplied rather than left to `toLocaleString()`'s default because that
	 * default is the ENVIRONMENT's, and the server's environment is not the
	 * browser's: a dashboard figure renders "1,240" on one side and "١٬٢٤٠" on the
	 * other, which Vue reports as a hydration mismatch on the most prominent
	 * number on the page. The Nuxt layer fills this from the active i18n locale.
	 */
	locale?: string;
}

/**
 * Host services the library depends on. Everything except `http` is optional —
 * sensible browser/no-op/English defaults are applied by {@link useDynamicUi}.
 */
export interface DynamicUiServices {
	/** HTTP adapter (required). */
	http: DynamicUiHttp;
	/** Public config consumed by the map components. */
	config?: DynamicUiConfig;
	/** Translate a key. Falls back to the built-in English dictionary, then the key. */
	t?: (key: string, fallback?: string) => string;
	/** Toast / notification sink. */
	notify?: DynamicUiNotifier;
	/** Navigate to a path/route. Defaults to `window.location.assign`. */
	navigate?: (to: string) => void;
	/** Go back. Defaults to `history.back()`. */
	navigateBack?: () => void;
	/** Lazy-load locale messages (used by the language tab selector). */
	loadLocaleMessages?: (code: string) => void | Promise<void>;
	/** Format an ISO date string for display. */
	formatDate?: (value: string) => string;
}

/** Built-in English strings so the library renders with no i18n configured. */
const DEFAULT_MESSAGES: Record<string, string> = {
	"ui.save": "Save",
	"ui.back": "Back",
	"ui.create": "Create",
	"ui.filter": "Filter",
	"ui.yes": "Yes",
	"ui.no": "No",
	// Tabbed-form batch save (§7) + the post-save destination prompt (§2.15).
	// Listed here — like every other chrome string — so a host translates them by
	// defining the same keys in its own message files; `t()` is consulted first.
	"ui.save_all": "Save all",
	"ui.saved": "Saved successfully",
	"ui.save_failed": "Could not save. Please try again.",
	"ui.where_to_next": "Where do you want to go?",
	"ui.stay_here": "Stay on this page",
	"common.DragImageHere": "Drag image here",
	"common.DragFileHere": "Drag file here",
	"common.OrClickToUpload": "or click to upload",
	"common.file": "File",
	"common.download": "Download",
};

/**
 * Registry-backed on purpose: this module gets evaluated more than once in a Vite
 * dev server. Importing the package by its bare specifier pulls the optimizer's
 * pre-bundled chunk, while the package's own `.vue` files import `../../context`
 * relatively and are served as source — two module instances. A plain `Symbol()`
 * would hand each one its own key, so `createDynamicUI()` would provide under the
 * first and `useDynamicUi()` would inject the second, get `null`, and throw.
 * `Symbol.for()` goes through the global symbol registry, so every copy of this
 * module resolves the same key. (SSR loads it once, which is why the bug is
 * client-only and invisible in a production build.)
 */
export const DYNAMIC_UI_KEY: InjectionKey<DynamicUiContext> = Symbol.for(
	"dynamic-ui-services",
);

/** What components/composables actually consume (services + resolved helpers). */
export interface DynamicUiContext extends Required<Pick<DynamicUiServices, "http">> {
	http: DynamicUiHttp;
	config: DynamicUiConfig;
	tr: (key: string, fallback?: string) => string;
	notify: Required<DynamicUiNotifier>;
	navigate: (to: string) => void;
	navigateBack: () => void;
	loadLocaleMessages: (code: string) => void | Promise<void>;
	formatDate: (value: string) => string;
}

const defaultFormatDate = (value: string) =>
	value ? new Date(value).toLocaleDateString() : "";

function buildContext(services: DynamicUiServices): DynamicUiContext {
	const tr = (key: string, fallback?: string) => {
		const fromHost = services.t?.(key);
		if (fromHost && fromHost !== key) {
			return fromHost;
		}
		return fallback ?? DEFAULT_MESSAGES[key] ?? key;
	};

	return {
		http: services.http,
		config: services.config ?? {},
		tr,
		notify: {
			success: services.notify?.success ?? (() => {}),
			error: services.notify?.error ?? (() => {}),
		},
		navigate:
			services.navigate ??
			((to: string) => {
				if (typeof window !== "undefined") window.location.assign(to);
			}),
		navigateBack:
			services.navigateBack ??
			(() => {
				if (typeof window !== "undefined") window.history.back();
			}),
		loadLocaleMessages: services.loadLocaleMessages ?? (() => {}),
		formatDate: services.formatDate ?? defaultFormatDate,
	};
}

/**
 * Install the library: `app.use(createDynamicUI({ http, t, notify, ... }))`.
 */
export function createDynamicUI(services: DynamicUiServices): Plugin {
	const ctx = buildContext(services);
	return {
		install(app: App) {
			app.provide(DYNAMIC_UI_KEY, ctx);
		},
	};
}

/**
 * Access the host services from inside a library component/composable.
 * Throws if {@link createDynamicUI} was never installed.
 */
export function useDynamicUi(): DynamicUiContext {
	const ctx = inject(DYNAMIC_UI_KEY);
	if (!ctx) {
		throw new Error(
			"[dynamic-ui] services not provided. Install the plugin: app.use(createDynamicUI({ http, ... }))",
		);
	}
	return ctx;
}
