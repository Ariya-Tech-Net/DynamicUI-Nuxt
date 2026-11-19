import {
	addComponentsDir,
	addImportsDir,
	createResolver,
	defineNuxtModule,
	extendPages,
	useLogger,
} from "@nuxt/kit";

export interface DynamicUiModuleOptions {
	/**
	 * The catch-all route that asks the backend what an unmatched URL is
	 * (NUXT_INTEGRATION.md §10). OFF by default: turning it on changes what a host
	 * does with every 404 in the app, which is not a thing to inherit silently by
	 * upgrading the layer.
	 */
	dynamicPage?: {
		enabled?: boolean;
		/** Layout the resolved page renders inside. */
		layout?: string;
		/** Narrow the match to one subtree, e.g. `/panel/:pathMatch(.*)*`. */
		path?: string;
	};

	/**
	 * Warn at build/dev start about every env key this layer reads that nothing has
	 * set (see DYNAMIC_UI_ENV_KEYS below). ON by default: each of those keys has a
	 * fallback, so an unset one is invisible until the feature it feeds silently
	 * does nothing. Set `false` to silence the whole block.
	 */
	envWarnings?: boolean;
}

/**
 * Every env key this layer reads, and what the app does when nothing sets it.
 *
 * `nuxt.config.ts` bakes these into `runtimeConfig.public.dynamicUi` defaults at
 * BUILD time, so an unset key is silent there — it just produces `""` (or a
 * built-in path) and the feature it feeds quietly does nothing. That failure
 * surfaces hours later as "the map is grey" or "every request 404s against the
 * Nuxt origin", which is why this table exists: one warning at build/dev start,
 * naming the key and the consequence.
 *
 * `runtimeEnv` is NOT a duplicate of `env`. `env` is what nuxt.config.ts reads
 * while the app is being built; `runtimeEnv` is the name Nuxt derives from the
 * config PATH (`public.dynamicUi.googleMapsApiKey` → `NUXT_PUBLIC_DYNAMIC_UI_…`),
 * which is the only one that can still move the value in an already-built app.
 * They coincide for `apiBase` and diverge for the rest — see README §2.4.
 */
interface DynamicUiEnvKey {
	/** Read by nuxt.config.ts at build time. */
	env: string;
	/** Key under `runtimeConfig.public.dynamicUi`. */
	key: string;
	/** Nuxt's derived name for overriding the same key in a BUILT app. */
	runtimeEnv: string;
	/** What nuxt.config.ts falls back to — `""` means "the feature is off". */
	fallback: string | boolean;
	/** The consequence, in the terms the symptom will show up in. */
	effect: string;
}

const DYNAMIC_UI_ENV_KEYS: DynamicUiEnvKey[] = [
	{
		env: "NUXT_PUBLIC_DYNAMIC_UI_API_BASE",
		key: "apiBase",
		runtimeEnv: "NUXT_PUBLIC_DYNAMIC_UI_API_BASE",
		fallback: "",
		effect:
			"the fallback $fetch adapter sends relative paths to the Nuxt origin. Harmless when the host provides its own $dynamicUiHttp or proxies the API; a 404 on every request otherwise.",
	},
	{
		env: "NUXT_PUBLIC_DYNAMIC_UI_PAGE_RESOLVE_URL",
		key: "pageResolveUrl",
		runtimeEnv: "NUXT_PUBLIC_DYNAMIC_UI_PAGE_RESOLVE_URL",
		fallback: "",
		effect: "the §10 catch-all resolves nothing — every unmatched URL is a plain 404, and no request is made.",
	},
	{
		env: "NUXT_PUBLIC_DYNAMIC_UI_API_VERSION",
		key: "apiVersion",
		runtimeEnv: "NUXT_PUBLIC_DYNAMIC_UI_API_VERSION",
		fallback: "v1",
		effect: "platformUrl and pageResolveUrl are pinned to /api/v1/… (an explicitly versioned url is used as written).",
	},
	{
		env: "NUXT_PUBLIC_DYNAMIC_UI_PLATFORM_URL",
		key: "platformUrl",
		runtimeEnv: "NUXT_PUBLIC_DYNAMIC_UI_PLATFORM_URL",
		fallback: "",
		effect:
			"branding (§11) is never requested — the built-in palette and the host's own name/logo props apply.",
	},
	{
		env: "NUXT_PUBLIC_DYNAMIC_UI_DEFAULT_THEME",
		key: "defaultTheme",
		runtimeEnv: "NUXT_PUBLIC_DYNAMIC_UI_DEFAULT_THEME",
		fallback: "panel",
		effect:
			"an unbranded tenant gets the `panel` preset in the --dui-default-* tier (§11.8). Set another preset name to change it, or \"\" to paint none and keep the library's legacy palette.",
	},
	{
		env: "NUXT_PUBLIC_GOOGLE_MAPS_API_KEY",
		key: "googleMapsApiKey",
		runtimeEnv: "NUXT_PUBLIC_DYNAMIC_UI_GOOGLE_MAPS_API_KEY",
		fallback: "",
		effect:
			"MapPicker/MapView render the keyless Leaflet/OSM components instead of Google Maps.",
	},
	{
		env: "NUXT_PUBLIC_MAP_QUERY",
		key: "mapQuery",
		runtimeEnv: "NUXT_PUBLIC_DYNAMIC_UI_MAP_QUERY",
		fallback: "",
		effect:
			'every map opens on its component default rather than a configured centre ("lat,lng").',
	},
	{
		env: "NUXT_PUBLIC_DYNAMIC_UI_VOICE_TRANSCRIBE_URL",
		key: "voiceTranscribeUrl",
		runtimeEnv: "NUXT_PUBLIC_DYNAMIC_UI_VOICE_TRANSCRIBE_URL",
		fallback: "",
		effect:
			"`->voice()` fields dictate only in the languages the browser recognises (English, Arabic); Kurdish is listed as unavailable. Ticket screens are unaffected — their portal meta carries its own URL.",
	},
	{
		env: "NUXT_PUBLIC_DYNAMIC_UI_ENCRYPTION_PUBLIC_KEY",
		key: "encryptionPublicKey",
		runtimeEnv: "NUXT_PUBLIC_DYNAMIC_UI_ENCRYPTION_PUBLIC_KEY",
		fallback: "",
		effect: "requests and responses are not payload-encrypted (§17) and rely on HTTPS alone.",
	},
	{
		env: "NUXT_IS_PREVIEW_MODE",
		key: "forceAriyaLogo",
		runtimeEnv: "NUXT_PUBLIC_DYNAMIC_UI_FORCE_ARIYA_LOGO",
		fallback: false,
		effect:
			"AppSplash shows the host's own logo. Correct for production; on a preview/staging deploy it means that build is NOT visibly distinguishable from production.",
	},
];

/**
 * One grouped warning naming every layer env key that nothing set.
 *
 * Runs on `modules:done` rather than inside `setup()` so a host module that writes
 * `runtimeConfig` is already accounted for — a value supplied any way at all counts
 * as set, and only a key that genuinely fell through to the layer's own fallback is
 * reported. A key is "set" when the build-time env is non-empty, the runtime-override
 * env is non-empty, or the resolved config value differs from what nuxt.config.ts
 * would have produced on its own.
 */
function warnUnsetEnv(nuxt: any) {
	const logger = useLogger("dynamic-ui");
	const cfg = (nuxt.options?.runtimeConfig?.public?.dynamicUi ?? {}) as Record<
		string,
		unknown
	>;
	const env = (name: string) => (process.env[name] ?? "").trim() !== "";

	const unset = DYNAMIC_UI_ENV_KEYS.filter((k) => {
		if (env(k.env) || env(k.runtimeEnv)) return false;
		const value = cfg[k.key];
		// A boolean key (forceAriyaLogo) is "set" only when it is actually on;
		// `false` is indistinguishable from nobody having asked for it.
		if (typeof k.fallback === "boolean") return value !== true;
		// An empty value is the fallback whatever produced it. A non-empty value
		// that differs from the fallback can only have come from the host's config.
		return !value || value === k.fallback;
	});

	if (!unset.length) return;

	const lines = unset.map(
		(k) =>
			`  ${k.env}  →  dynamicUi.${k.key}` +
			`\n      ${k.fallback === "" || k.fallback === false ? "unset" : `defaults to ${k.fallback}`} — ${k.effect}` +
			(k.runtimeEnv === k.env
				? ""
				: `\n      in a built app, override with ${k.runtimeEnv}`),
	);

	logger.warn(
		`${unset.length} of ${DYNAMIC_UI_ENV_KEYS.length} env keys are not set:\n\n` +
			`${lines.join("\n\n")}\n\n` +
			"  Set them in .env, or pass the values through runtimeConfig.public.dynamicUi\n" +
			"  in nuxt.config.ts. Silence this with `dynamicUi: { envWarnings: false }`.\n",
	);
}

/**
 * Registers the layer's Nuxt-tier auto-imports.
 *
 * Why a module instead of relying on Nuxt's layer scanning: a host that declares
 * its own `components: { dirs: [...] }` or `imports: { dirs: [...] }` replaces the
 * defaults, which can shadow a layer's `app/components` and `app/composables`.
 * `addComponentsDir` / `addImportsDir` append to the registry unconditionally, so
 * `<DuiSidebar>` and `useDark()` are available no matter how the host configures
 * itself. (Nuxt de-duplicates by file path, so a host that *doesn't* override
 * still ends up with exactly one registration.)
 *
 * Plugins (app/plugins) and layouts (app/layouts) are left to Nuxt's normal layer
 * scanning — nothing a host sets can shadow those.
 */
export default defineNuxtModule<DynamicUiModuleOptions>({
	meta: {
		name: "@ariyatech/dynamic-ui",
		configKey: "dynamicUi",
	},

	setup(options, nuxt) {
		const { resolve } = createResolver(import.meta.url);

		// `pathPrefix: false` keeps the filename as the component name, so nested
		// folders never leak into it. The `Dui` prefix is baked into the filenames
		// rather than applied here, so a grep for `DuiSidebar` finds the file.
		addComponentsDir({
			path: resolve("./app/components"),
			pathPrefix: false,
			global: false,
		});

		addImportsDir(resolve("./app/composables"));

		// The §10 catch-all, opt-in. Pushed LAST so every scanned page outranks it —
		// it is meant to see only the URLs that would otherwise have 404'd.
		//
		// A host that builds its own route table in `router.options.ts` never sees
		// this: `routes()` receives the scanned list and returns a replacement, so a
		// host that ignores the argument drops this route along with everything else.
		// That host appends `dynamicPageRoute()` itself — see app/dynamic-page/route.ts.
		if (options.dynamicPage?.enabled) {
			extendPages((pages) => {
				pages.push({
					name: "dynamic-ui-page",
					path: options.dynamicPage?.path ?? "/:pathMatch(.*)*",
					file: resolve("./app/dynamic-page/DynamicPageRoute.vue"),
					meta: options.dynamicPage?.layout
						? { layout: options.dynamicPage.layout }
						: {},
				});
			});
		}

		// Hooked rather than called inline: on `modules:done` a host module that
		// writes runtimeConfig itself has already run, so supplying a value that way
		// counts as setting the key instead of drawing a spurious warning.
		if (options.envWarnings !== false) {
			nuxt.hook("modules:done", () => warnUnsetEnv(nuxt));
		}
	},
});
