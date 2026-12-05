<script setup lang="ts">
/**
 * The catch-all route component for server-resolved pages (NUXT_INTEGRATION.md §10).
 *
 * Registered LAST, so it only ever sees URLs no real page claimed — it is the
 * frontend's 404 handler, asking the backend "is this actually a page?" before
 * giving up. The server answers with a descriptor (table, form, show, tree, cards,
 * html) or with nothing, and nothing means this renders `<DynamicErrorPage>` itself.
 *
 * A failed resolve is rendered IN PLACE, not raised as a Nuxt fatal error. It used
 * to call `showError()` with `fatal: true` — correct for "the app itself broke",
 * wrong for "this one URL has nothing behind it", which is the overwhelmingly
 * common case (a stale link, a bot probing `/wp-admin`, a deleted record). `fatal`
 * unmounts the WHOLE app and mounts only the host's `error.vue` in its place — so
 * an admin whose bookmark points at a deleted product lost their sidebar and every
 * other open tab's worth of client state just to be told "not found". Rendering
 * `<DynamicErrorPage>` here instead keeps this route's own layout (and everything
 * else in the app) exactly as mounted; only this route's own content changes.
 *
 * The HTTP status is still reported faithfully — `setResponseStatus` sets it on
 * the real response without touching Nuxt's fatal-error machinery, so a 404 still
 * answers 404 (crawlers, uptime checks and cache layers all see the real code),
 * a bot still can't tell this apart from a hand-rolled 404 page, and a 401/403/5xx
 * still carries its own status for a host that inspects it.
 *
 * Deliberately NOT under `app/pages/`: Nuxt auto-scans a layer's pages directory,
 * which would force this route on every host that extends the layer. Registering it
 * from `module.ts` (or from a host's own `router.options.ts`) is what keeps it
 * opt-in. See app/dynamic-page/route.ts.
 */
import { versionedApiUrl } from "@ariyatech/dynamic-ui/utils/apiVersion";
import { computed, ref, watch } from "vue";
import {
	navigateTo,
	setPageLayout,
	setResponseStatus,
	useAsyncData,
	useNuxtApp,
	useRequestEvent,
	useRequestURL,
	useRoute,
	useRuntimeConfig,
} from "#app";
import { DynamicErrorPage, DynamicPageComponent, useDynamicPage } from "@ariyatech/dynamic-ui";
import { usePreloadedPages } from "../composables/usePreloadedPages";

const route = useRoute();
const nuxtApp = useNuxtApp();
const cfg = ((useRuntimeConfig().public as any).dynamicUi ?? {}) as Record<string, string>;
// No fallback endpoint: unset means "this app has no resolver", so nothing is
// requested and every URL that reaches this route renders as a plain 404 below.
const resolveUrl = versionedApiUrl(cfg.pageResolveUrl || "", cfg.apiVersion);

/**
 * Where the inline error screen's "home"/"sign in" buttons go. Both are
 * `dynamicPageRoute()` options (see route.ts), read as route meta because this
 * component has no parent to take them as props from (it is mounted directly by
 * `<RouterView>`) — the same reason `layout` already travels this way.
 */
const homePath = computed(() => (route.meta.home as string | undefined) ?? "/");
const loginPath = computed(() => (route.meta.loginPath as string | undefined) ?? "/login");

/**
 * The domain the USER is on, sent with every resolve.
 *
 * The backend cannot infer it: the `Host` header it sees belongs to the request the
 * frontend made, which is the API's own domain (`api.example.com`) — and under SSR
 * it is the server making that call, not the browser. So a multi-domain deployment
 * — `admin.acme.com` and `shop.acme.com` served by one app — has no other way to
 * tell which one a path was requested from. `useRequestURL()` resolves correctly on
 * both sides: from the incoming request on the server, from `location` on the client.
 */
const domain = useRequestURL().host;

const { page, state, resolvePage, showPage, reload } = useDynamicPage();

/**
 * The path handed to the backend.
 *
 * Built from `pathMatch` rather than `route.path` because @nuxtjs/i18n has already
 * stripped the locale prefix from the param — so `/ar/products` and `/products`
 * both resolve as `/products`, and a backend never has to know the app's locale
 * strategy to match a route. The active locale still travels, as a query param.
 */
const path = computed(() => {
	const match = route.params.pathMatch;
	const segments = Array.isArray(match) ? match : match ? [String(match)] : [];
	return `/${segments.join("/")}`;
});

const locale = computed(() => (nuxtApp.$i18n as any)?.locale?.value as string | undefined);

// `useAsyncData` rather than a bare top-level await: it transfers the payload from
// server to client, so the page is not resolved twice per navigation, and it lets
// the SSR response carry a real 404 status instead of a 200 with an error in it.
//
// The key is REACTIVE, and that is load-bearing. Vue Router REUSES this component
// between two dynamic pages (same route record, different params), so setup does not
// re-run — a key built once from `path.value` would therefore stay pinned to the
// FIRST path the instance ever rendered, and every later page in that instance would
// be cached under it. Navigate `/pay-for-me` → `/pay-for-me/create` and the create
// descriptor is stored as `dui-page:/pay-for-me`; come back to `/pay-for-me` on a
// fresh instance and useAsyncData hands back that cached payload, so the CREATE page
// renders at the index URL until (and unless) the re-resolve overwrites it. A
// per-path key gives each path its own cache entry, and Nuxt watches the key itself
// — which also covers what `watch: [path]` used to, since the key is derived from it.
//
// The handler runs through `runWithContext` because the HTTP adapter inside it is the
// HOST'S: a real one refreshes a token, reads a cookie or redirects on a 401, all of
// which are Nuxt composables, and a refresh fired from an event handler or a retry
// reaches them with no context on the stack. Supplying one costs nothing and is the
// difference between the host's 401 handling running and it throwing
// "[nuxt] instance unavailable" out of a resolve.
//
// A sidebar link may already carry its descriptor (§9.6), which saves the request.
// Only for the bare URL: a query string can change what a resolver answers, and the
// preload was built without one. `askServer` is set by a reload, which exists to get
// a fresh answer.
const preloadedPages = usePreloadedPages();
let askServer = false;
// True while reloadPage() runs: the page on screen stays, with no spinner, until
// the new descriptor replaces it (a show page's live refresh, or the re-fetch after
// an action). A ref, since the template reads it.
const refreshing = ref(false);

const { data, refresh, status } = await useAsyncData(
	computed(() => `dui-page:${path.value}`),
	() => {
		if (!resolveUrl) return Promise.resolve(null);

		const query = {
			...route.query,
			domain,
			...(locale.value ? { locale: locale.value } : {}),
		};
		const preloaded = askServer || Object.keys(route.query).length
			? null
			: preloadedPages.find(path.value, locale.value ?? "");

		return preloaded
			? Promise.resolve(showPage(preloaded, resolveUrl, path.value, query))
			: refreshing.value && (page.value ?? data.value)
				// A refresh of the page on screen: quiet (no spinner, no bar), and a
				// failed one keeps that page — `page` is null when the server rendered
				// it, so the cached `data` is the page shown. A 404 still ends it.
				? nuxtApp.runWithContext(() => resolvePage(resolveUrl, path.value, query, true))
					.then((fresh) => fresh ?? (state.value.notFound ? null : (page.value ?? data.value ?? null)))
				: nuxtApp.runWithContext(() => resolvePage(resolveUrl, path.value, query));
	},
);

/**
 * Apply the layout the SERVER chose for this page.
 *
 * It has to come from the payload, not from the route: this route is registered
 * once and renders every dynamic page in the app, so a layout fixed at registration
 * would put an admin table and a customer detail page in the same shell. Only the
 * backend knows which a given URL is — that is the same knowledge that let it pick
 * the page type at all.
 *
 * `setPageLayout` is a no-op when passed nothing, so a payload that omits `layout`
 * simply keeps the route's own fallback.
 *
 * Only when it CHANGES the layout. Most pages name the layout the route already has,
 * and calling `setPageLayout` during SSR from inside a component logs Nuxt's
 * "should not be called on the server within a component" warning on every page
 * load — for a call that changed nothing.
 */
function applyLayout() {
	const layout = data.value?.layout;
	if (layout && layout !== route.meta.layout) setPageLayout(layout);
}

// Through the context for the same reason the watcher below is: this line sits after
// a top-level `await`, so the Nuxt context that setup started with is already off the
// stack by the time `setPageLayout` asks for it.
nuxtApp.runWithContext(applyLayout);

/**
 * The statuses this route ANSWERS WITH rather than swallowing.
 *
 * A resolve that came back 401 or 403 is not a broken backend — it is the backend
 * saying who the caller is, and `<DynamicErrorPage>` renders a "sign in" button for
 * it (§13), not a redirect: only the caller knows which portal it is on and which
 * cookie holds that portal's token. Collapsing every failure into the generic "the
 * API is unreachable" status threw that fact away — a dead server and an expired
 * session both used to show "Bad Gateway".
 *
 * Every real status is passed through, not a chosen few: 419 (Laravel's expired
 * session), 429 and 503 are all things a host may want to answer differently, and a
 * whitelist here would silently flatten the next one nobody thought of. 404 never
 * reaches this — it is "no page", handled above.
 *
 * RANGE-CHECKED because `statusOf()` reads `error.data.status` among its spellings,
 * and that is a field of a JSON body rather than a real HTTP status. Anything outside
 * 400–599 is not a status this can answer with.
 */
function failureStatus(): number {
	const status = state.value.status;
	if (status !== null && status >= 400 && status <= 599) {
		return status;
	}
	// No usable status ⇒ the request never completed (DNS, TLS, CORS, a timeout).
	// 502 is the honest answer to that, and is what this always used to say.
	return 502;
}

/**
 * The status to show when a resolve produced no page.
 *
 * A failed REQUEST is not a missing page — collapsing the two would make a
 * backend outage look like every URL in the app having been deleted — so only a
 * real request failure keeps `failureStatus()`'s own code; no error at all just
 * means "no such page", i.e. 404.
 */
const errorStatus = computed(() => (state.value.error ? failureStatus() : 404));

/**
 * Put the real status on the response, without Nuxt's fatal-error machinery.
 *
 * SERVER ONLY: the status line is already sent by the time a client-side
 * navigation could reach this, so there is nothing left to set — `errorStatus`
 * still drives the inline `<DynamicErrorPage>` below on the client, which is
 * the part a visitor actually sees.
 */
function reportStatus() {
	if (!import.meta.server) return;
	const event = useRequestEvent();
	if (event) setResponseStatus(event, errorStatus.value);
}

// No page on first setup: report the status now, through the context — see the
// watcher below for why every Nuxt call in this file goes through it.
if (!data.value) {
	nuxtApp.runWithContext(reportStatus);
}

// Later client-side navigations: setup has already run, so the check above can
// never fire again — the watcher is its equivalent once the app is live.
//
// EVERYTHING NUXT IN HERE RUNS THROUGH `runWithContext`, and that is not belt-and-
// braces. A watcher callback fires from a reactive flush: there is no component
// instance current and no Nuxt context on the stack, so `useNuxtApp()` — which
// `setPageLayout` and `useRequestEvent` both reach for — has nothing to resolve
// against and throws "[nuxt] instance unavailable". The failing path was the one
// that mattered most: a resolve that came back 401/403 lands here with `resolved`
// null, so the very check that should have shown a sign-in prompt crashed the
// page instead. `nuxtApp` was captured during setup, when the context still existed.
watch(data, (resolved) => {
	if (!resolved) {
		nuxtApp.runWithContext(reportStatus);
		return;
	}
	// A navigation can land on a page with a different layout — an admin table to a
	// customer-facing detail page — so this re-runs per resolve, not just at setup.
	nuxtApp.runWithContext(applyLayout);
});

/**
 * The inline error screen's buttons. `retry` re-resolves in place (a 4xx will
 * just fail the same way again, which is exactly why `<DynamicErrorPage>` only
 * offers it on a 5xx); `home`/`login` navigate, through the context for the same
 * reason `reloadPage` below does — a click handler has none of its own.
 */
function onErrorAction(action: "home" | "retry" | "login") {
	if (action === "retry") {
		reloadPage();
		return;
	}
	nuxtApp.runWithContext(() => navigateTo(action === "login" ? loginPath.value : homePath.value));
}

/**
 * Re-resolve this page. Handed to the component so a show page's own actions
 * refresh the whole descriptor; `refresh()` keeps the useAsyncData cache in step
 * rather than leaving it holding the pre-action payload.
 *
 * Called from a component EVENT (a show page's action button), i.e. from outside
 * any Nuxt context — and `refresh()` reaches for the Nuxt app to find the cache it
 * is refreshing. Same fix, same reason as the watcher above.
 */
async function reloadPage() {
	askServer = true;
	refreshing.value = true;
	try {
		await nuxtApp.runWithContext(() => refresh());
		if (!data.value) await nuxtApp.runWithContext(() => reload());
	}
	finally {
		askServer = false;
		refreshing.value = false;
	}
}
</script>

<!--
  No slots and no emit handler on <DynamicPageComponent>, and neither is an
  oversight: a component rendered by <RouterView> has no parent to take a slot
  from or emit to. So a host that needs either — a `#custom` show section, or
  its own handling of an `emitName` row action — writes its own catch-all route
  around <DynamicPageComponent> instead of using this one. That is the
  documented escape hatch (README § Dynamic pages); everything else works with
  no host file at all. <DynamicErrorPage>'s `action` event is handled locally
  (`onErrorAction`) for the same reason — there is nowhere else for it to go.
-->
<template>
  <DynamicPageComponent
    v-if="page || data || status === 'pending'"
    :page="page ?? data"
    :loading="status === 'pending' && !refreshing"
    :reload="reloadPage" />
  <DynamicErrorPage
    v-else
    :status="errorStatus"
    :home="homePath"
    @action="onErrorAction" />
</template>
