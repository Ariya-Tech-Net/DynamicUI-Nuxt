<script setup lang="ts">
/**
 * The catch-all route component for server-resolved pages (NUXT_INTEGRATION.md §10).
 *
 * Registered LAST, so it only ever sees URLs no real page claimed — it is the
 * frontend's 404 handler, asking the backend "is this actually a page?" before
 * giving up. The server answers with a descriptor (table, form, show, tree, cards,
 * html) or with nothing, and nothing means the host's own `error.vue` renders.
 *
 * Deliberately NOT under `app/pages/`: Nuxt auto-scans a layer's pages directory,
 * which would force this route on every host that extends the layer. Registering it
 * from `module.ts` (or from a host's own `router.options.ts`) is what keeps it
 * opt-in. See app/dynamic-page/route.ts.
 */
import { computed, watch } from "vue";
import {
	createError,
	setPageLayout,
	showError,
	useAsyncData,
	useNuxtApp,
	useRequestURL,
	useRoute,
	useRuntimeConfig,
} from "#app";
import { DynamicPageComponent, useDynamicPage } from "@ariyatech/dynamic-ui";

const route = useRoute();
const nuxtApp = useNuxtApp();
const cfg = ((useRuntimeConfig().public as any).dynamicUi ?? {}) as Record<string, string>;
const resolveUrl = cfg.pageResolveUrl || "/api/dynamic-page";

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

const { page, state, resolvePage, reload } = useDynamicPage();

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
const { data, refresh, status } = await useAsyncData(
	computed(() => `dui-page:${path.value}`),
	() =>
		nuxtApp.runWithContext(() =>
			resolvePage(resolveUrl, path.value, {
				...route.query,
				domain,
				...(locale.value ? { locale: locale.value } : {}),
			}),
		),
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
 */
function applyLayout() {
	const layout = data.value?.layout;
	if (layout) setPageLayout(layout);
}

// Through the context for the same reason the watcher below is: this line sits after
// a top-level `await`, so the Nuxt context that setup started with is already off the
// stack by the time `setPageLayout` asks for it.
nuxtApp.runWithContext(applyLayout);

/**
 * The statuses this route ANSWERS WITH rather than swallowing.
 *
 * A resolve that came back 401 or 403 is not a broken backend — it is the backend
 * saying who the caller is, and only the host can act on that (its auth middleware
 * owns the redirect to /login, exactly as §9.6 says of the session request). Raising
 * it as the generic "the API is unreachable" status threw that fact away: the host's
 * `error.vue` saw a 502, could not tell an expired session from a dead server, and
 * the user got "Bad Gateway" on what was really a sign-in prompt.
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

/** The error to raise when a resolve produced no page. */
function resolutionError() {
	// A failed REQUEST is not a missing page. Collapsing the two would make a
	// backend outage look like every URL in the app having been deleted.
	return state.value.error
		? createError({ statusCode: failureStatus(), statusMessage: state.value.error, fatal: true })
		: createError({ statusCode: 404, statusMessage: "Page Not Found", fatal: true });
}

// No page on first setup: raise the error through `showError`, NOT by throwing.
//
// A throw out of setup travels Vue's error handler, which Nuxt surfaces as the
// `vue:error` hook — and error trackers report that hook UNCONDITIONALLY.
// @sentry/nuxt does: every URL nobody has a page for, every bot probing
// `/wp-admin`, became a Sentry issue. `showError` goes through `app:error`
// instead, which is the hook those trackers filter on status (Sentry drops
// 3xx/4xx there), so a 404 or a 403 stays out of the tracker while a real 5xx
// is still reported.
//
// The HTTP status is unchanged: on the server, `showError` records the error on
// the payload and Nuxt's renderer answers with its status once the render
// finishes, exactly as the throw did. The template below is guarded, so nothing
// renders against the missing descriptor in the meantime.
if (!data.value) {
	nuxtApp.runWithContext(() => showError(resolutionError()));
}

// Later client-side navigations: setup has already run, so the check above can
// never fire again — the watcher is its equivalent once the app is live.
//
// EVERYTHING NUXT IN HERE RUNS THROUGH `runWithContext`, and that is not belt-and-
// braces. A watcher callback fires from a reactive flush: there is no component
// instance current and no Nuxt context on the stack, so `useNuxtApp()` — which
// `setPageLayout` and `showError` both reach for — has nothing to resolve against
// and throws "[nuxt] instance unavailable". The failing path was the one that
// mattered most: a resolve that came back 401/403 lands here with `resolved` null,
// so the very request that should have sent the user to sign in crashed the page
// instead. `nuxtApp` was captured during setup, when the context still existed.
watch(data, (resolved) => {
	if (!resolved) {
		nuxtApp.runWithContext(() => showError(resolutionError()));
		return;
	}
	// A navigation can land on a page with a different layout — an admin table to a
	// customer-facing detail page — so this re-runs per resolve, not just at setup.
	nuxtApp.runWithContext(applyLayout);
});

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
	await nuxtApp.runWithContext(() => refresh());
	if (!data.value) await nuxtApp.runWithContext(() => reload());
}
</script>

<!--
  No slots and no emit handler here, and neither is an oversight: a component
  rendered by <RouterView> has no parent to take a slot from or emit to. So a host
  that needs either — a `#custom` show section, or its own handling of an
  `emitName` row action — writes its own catch-all route around
  <DynamicPageComponent> instead of using this one. That is the documented escape
  hatch (README § Dynamic pages); everything else works with no host file at all.
-->
<template>
  <DynamicPageComponent
    v-if="page || data || status === 'pending'"
    :page="page ?? data"
    :loading="status === 'pending'"
    :reload="reloadPage" />
</template>
