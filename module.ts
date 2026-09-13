import {
	addComponentsDir,
	addImportsDir,
	createResolver,
	defineNuxtModule,
	extendPages,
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

	setup(options) {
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
	},
});
