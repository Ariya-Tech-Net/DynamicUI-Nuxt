/**
 * Serve signed-in pages without server rendering, when an encryption key is set
 * (NUXT_INTEGRATION.md §17.6).
 *
 * The session token is then not sent to this server (useAuthToken), so it could not render
 * them anyway, and leaving them out keeps their data from the HTML, which a CDN can read.
 * With no key this does nothing, and every page renders on the server as usual.
 *
 * Which pages is the host's call: `dynamicUi.clientOnlyHosts` (exact hostnames) and
 * `clientOnlyPaths` (first path segment, after an optional locale prefix).
 */
export default defineEventHandler((event) => {
	const cfg = ((useRuntimeConfig(event).public as any).dynamicUi ?? {}) as Record<string, any>;
	if (!cfg.encryptionPublicKey) return;

	const host = (getRequestHeader(event, "host") ?? "").split(":")[0];
	const segments = event.path.split(/[?#]/)[0].split("/").filter(Boolean);
	const first = /^[a-z]{2}(?:-[a-zA-Z]+)?$/.test(segments[0] ?? "") ? segments[1] : segments[0];

	if ((cfg.clientOnlyHosts ?? []).includes(host) || (cfg.clientOnlyPaths ?? []).includes(first)) {
		event.context.nuxt = { ...event.context.nuxt, noSSR: true };
	}
});
