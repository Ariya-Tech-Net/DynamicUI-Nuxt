import { BUILT_IN_MESSAGES, builtInLanguage } from "./i18n/builtInMessages";
import { inject, type App, type InjectionKey, type Plugin } from "vue";
import { formatDateMedium } from "./utils/formatDate";
import type { VoiceSettings } from "./composables/useVoiceInput";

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
	/**
	 * Voice dictation (`->voice()` fields, the ticket composer). Without a
	 * `transcribeUrl` the browser engine still works for the languages it can
	 * dictate; the server-only ones (Kurdish) show as unavailable. A ticket
	 * portal's `meta.voice` overrides this per screen.
	 */
	voice?: VoiceSettings;
	/**
	 * Where `<CountryFlagIcon>` loads a flag from: a URL template with `{code}`
	 * (lower-case ISO alpha-2) or `{CODE}`, e.g. `"/flags/{code}.svg"` for
	 * `flag-icons` files a host serves. Core cannot bundle them itself — a glob into
	 * the host's node_modules resolves differently per install — and emoji flags
	 * are not an option (Windows has no glyphs for them). Unset → an ISO-code chip.
	 */
	countryFlagUrl?: string;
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
	/**
	 * Components for the server-declared `custom` fields and sections
	 * (§2.13 / §6.2), keyed by the name the backend sends.
	 *
	 *     customComponents: { TeethSelector, TeethChart }
	 *
	 * Registering them here is what removes the need for a host PAGE per portal
	 * whose only job was to pass a `#custom` slot down. Lookup tolerates casing
	 * and separators, so "TeethChart", "teeth-chart" and "teeth_chart" all find
	 * the same component.
	 *
	 * A `#custom` slot still wins where one is given, so adopting this is
	 * additive rather than a migration.
	 */
	customComponents?: Record<string, unknown> | (() => Record<string, unknown>);
}

// The package's own strings in English, Arabic and Kurdish — core/i18n/builtInMessages.
const DEFAULT_MESSAGES = BUILT_IN_MESSAGES.en;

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

/**
 * Normalise a custom-component name so the registry is forgiving about casing
 * and separators: "TeethChart", "teeth-chart" and "teeth_chart" are one key.
 *
 * A server that spells a component slightly differently from the host that
 * registered it would otherwise render NOTHING — silently, because an absent
 * custom component is indistinguishable from a field the schema chose to omit.
 */
export function normaliseCustomName(name: unknown): string {
	return String(name ?? "")
		.toLowerCase()
		.replace(/[-_\s]/g, "");
}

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
	/**
	 * A host component registered for a server-declared `custom` field or
	 * section (§2.13 / §6.2), or null when nothing is registered under that name.
	 *
	 * This is what lets a host stop writing a page file per portal just to pass
	 * a `#custom` slot down. The slots still work and still WIN — see
	 * DynamicFormInput — so registering is additive, not a migration.
	 */
	customComponent: (name: unknown) => unknown | null;
}

// The host's language when it supplied one (`config.locale`), read per call so a
// language switch re-formats without a reload.
//
// A medium date ("26 Aug 2026"), Latin digits, and a bare `yyyy-MM-dd` read as a local
// date — see utils/formatDate. A host that passes its own `formatDate` keeps it.
const defaultFormatDate = (locale?: () => string | undefined) => (value: string) =>
	value ? formatDateMedium(value, locale?.()) : "";

function buildContext(services: DynamicUiServices): DynamicUiContext {
	/*
	 * Resolved LAZILY, and that is not an optimisation.
	 *
	 * Layer plugins run BEFORE host plugins, so whatever the host wants to
	 * register does not exist yet when this context is built — the same ordering
	 * that makes `$dynamicUiHttp` a lazy read rather than a captured value. A
	 * registry snapshotted here would be permanently empty for exactly the hosts
	 * that use it.
	 *
	 * Memoised after the first successful lookup so the normalising loop does not
	 * run on every render of every custom field.
	 */
	let registry: Record<string, unknown> | null = null;

	const resolveRegistry = (): Record<string, unknown> => {
		if (registry) return registry;

		const source = services.customComponents;
		const entries = typeof source === "function" ? source() : source;

		// Not cached until something is actually registered: a host plugin that
		// has not run yet would otherwise pin an empty registry forever.
		if (!entries || Object.keys(entries).length === 0) return {};

		registry = {};
		for (const [name, component] of Object.entries(entries)) {
			registry[normaliseCustomName(name)] = component;
		}
		return registry;
	};

	// Host first (an app's own wording wins), then the package's table in the ACTIVE
	// language, then the call site's English. The locale is read per call, so a
	// language switch re-renders in the new language.
	const tr = (key: string, fallback?: string) => {
		const fromHost = services.t?.(key);
		if (fromHost && fromHost !== key) {
			return fromHost;
		}
		const lang = builtInLanguage(services.config?.locale);
		const builtIn = lang && lang !== "en" ? BUILT_IN_MESSAGES[lang][key] : undefined;
		return builtIn ?? fallback ?? DEFAULT_MESSAGES[key] ?? key;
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
		formatDate: services.formatDate ?? defaultFormatDate(() => services.config?.locale),
		customComponent: (name: unknown) => resolveRegistry()[normaliseCustomName(name)] ?? null,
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
