import type { RouteRecordRaw } from "vue-router";

/**
 * The catch-all route record for server-resolved pages (NUXT_INTEGRATION.md §10).
 *
 * Two ways to register it, and which one you want depends on how the host builds
 * its router:
 *
 * 1. **File-based routing** — set the module flag and the layer registers this for
 *    you, no host file at all:
 *
 *        // nuxt.config.ts
 *        dynamicUi: { dynamicPage: { enabled: true, layout: 'dynamic-panel' } }
 *
 * 2. **A hand-built `router.options.ts`** — a host that composes its own route
 *    table never sees the module's registration, because `routes()` replaces the
 *    scanned list. Append this instead:
 *
 *        // app/router.options.ts
 *        import type { RouterConfig } from '@nuxt/schema'
 *        import { dynamicPageRoute } from '#dynamic-ui-app/dynamic-page/route'
 *
 *        export default <RouterConfig>{
 *          routes: (_routes) => [
 *            ..._routes,
 *            // `layout` here is only the FALLBACK — the server sends the real one
 *            // per page, since one route renders both admin and customer screens.
 *            dynamicPageRoute({ layout: 'dynamic-panel' }),
 *          ],
 *        }
 *
 * Either way it must come LAST. `/:pathMatch(.*)*` ranks below every concrete path
 * in vue-router's own ordering, so a real page always wins — but a host with its
 * own catch-all should still put that one first, since two routes matching the same
 * URL resolve to whichever was registered earlier.
 */
export interface DynamicPageRouteOptions {
	/**
	 * FALLBACK layout, used only when the resolved page doesn't name one.
	 *
	 * The real choice is the server's: this route is registered once and renders
	 * every dynamic page in the app, so anything fixed here would put an admin
	 * table and a customer detail page in the same shell. The backend sends
	 * `layout` on the descriptor and the page applies it with `setPageLayout()`.
	 * Set this to whatever should apply when it doesn't.
	 *
	 * Set as route meta rather than via `definePageMeta`, which only applies to
	 * files Nuxt scanned out of `pages/` — this component is registered by hand, so
	 * it never goes through that pass.
	 */
	layout?: string;
	/**
	 * Where the inline error screen's "go home" button navigates on a failed
	 * resolve (401/403/404/5xx — see DynamicPageRoute.vue). Default `/`.
	 */
	home?: string;
	/**
	 * Where its "sign in" button navigates on a 401/419. Default `/login`.
	 *
	 * Both are route meta for the same reason `layout` is: this component is
	 * mounted directly by `<RouterView>`, with no parent to pass them as props.
	 * A host whose portals log in at different paths needs its own catch-all per
	 * portal (narrow `path` below to scope each one) rather than one shared route.
	 */
	loginPath?: string;
	/** Route name. Change it only if it collides with one of the host's own. */
	name?: string;
	/**
	 * The matched path. The default catches everything; narrow it to scope dynamic
	 * pages to one subtree — `/panel/:pathMatch(.*)*` leaves the rest of the app's
	 * 404s alone.
	 */
	path?: string;
	/** Extra route meta merged in (auth middleware flags, and so on). */
	meta?: Record<string, any>;
}

export function dynamicPageRoute(
	options: DynamicPageRouteOptions = {},
): RouteRecordRaw {
	const {
		layout,
		home,
		loginPath,
		name = "dynamic-ui-page",
		path = "/:pathMatch(.*)*",
		meta = {},
	} = options;

	return {
		name,
		path,
		// Lazily imported so the resolver page — and everything it pulls in, which is
		// every renderer in the library — stays out of the entry chunk for apps where
		// most routes are ordinary pages.
		component: () => import("./DynamicPageRoute.vue"),
		meta: {
			...meta,
			...(layout ? { layout } : {}),
			...(home ? { home } : {}),
			...(loginPath ? { loginPath } : {}),
		},
	};
}
