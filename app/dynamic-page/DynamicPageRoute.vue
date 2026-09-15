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
const { data, refresh, status } = await useAsyncData(
	computed(() => `dui-page:${path.value}`),
	() =>
		resolvePage(resolveUrl, path.value, {
			...route.query,
			domain,
			...(locale.value ? { locale: locale.value } : {}),
		}),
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

applyLayout();

/** The error to raise when a resolve produced no page. */
function resolutionError() {
	// A failed REQUEST is not a missing page. Collapsing the two would make a
	// backend outage look like every URL in the app having been deleted.
	return state.value.error
		? createError({ statusCode: 502, statusMessage: state.value.error, fatal: true })
		: createError({ statusCode: 404, statusMessage: "Page Not Found", fatal: true });
}

// First render (SSR and the initial client load): throw, so the HTTP response
// actually carries the status code rather than a 200 that merely looks like a 404.
if (!data.value) {
	throw resolutionError();
}

// Later client-side navigations: setup has already run, so the throw above can
// never fire again — `showError` is the equivalent once the app is live.
watch(data, (resolved) => {
	if (!resolved) {
		showError(resolutionError());
		return;
	}
	// A navigation can land on a page with a different layout — an admin table to a
	// customer-facing detail page — so this re-runs per resolve, not just at setup.
	applyLayout();
});

/**
 * Re-resolve this page. Handed to the component so a show page's own actions
 * refresh the whole descriptor; `refresh()` keeps the useAsyncData cache in step
 * rather than leaving it holding the pre-action payload.
 */
async function reloadPage() {
	await refresh();
	if (!data.value) await reload();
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
    :page="page ?? data"
    :loading="status === 'pending'"
    :reload="reloadPage" />
</template>
