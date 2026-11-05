import { ref, watch, type Ref } from "vue";
import { useCookie, useRuntimeConfig } from "#app";

/**
 * A session's bearer token, wherever this deploy keeps it (NUXT_INTEGRATION.md §17.6).
 *
 * With no encryption key it is an ordinary cookie, which also lets the server render
 * signed-in pages.
 *
 * With a key it lives in localStorage. A browser sends a cookie with every page load, in
 * the open as far as a CDN is concerned, since a CDN decrypts HTTPS to proxy the site.
 * From storage the token only leaves the browser sealed in an API call. The server then
 * cannot know who is signed in, so signed-in pages have to be client-only: list them in
 * `dynamicUi.clientOnlyHosts` / `clientOnlyPaths`. On the server this is always null.
 *
 * Adding or removing the key moves the token across on the next visit, so nobody is
 * signed out by the change.
 */
const stored = new Map<string, Ref<string | null>>();
const COOKIE_OPTIONS = { path: "/", sameSite: "lax", secure: !import.meta.dev } as const;

function read(name: string): string | null {
	try {
		return localStorage.getItem(name);
	} catch {
		// Storage can be blocked (private mode, site data disabled): signed out, not a crash.
		return null;
	}
}

function write(name: string, value: string | null): void {
	try {
		if (value) localStorage.setItem(name, value);
		else localStorage.removeItem(name);
	} catch {
		// Same as above. The session then lasts only until the page is reloaded.
	}
}

function adoptCookie(name: string): void {
	const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
	if (!match) return;
	if (match[1] && !read(name)) write(name, decodeURIComponent(match[1]));
	document.cookie = `${name}=; Max-Age=0; path=/`;
}

/** Whether tokens are in browser storage, so the server cannot see who is signed in. */
export const useAuthTokenIsHidden = (): boolean =>
	Boolean(((useRuntimeConfig().public as any).dynamicUi ?? {}).encryptionPublicKey);

export const useAuthToken = (name: string): Ref<string | null> => {
	if (!useAuthTokenIsHidden()) {
		const cookie = useCookie<string | null>(name, COOKIE_OPTIONS);
		if (import.meta.client) {
			const left = read(name);
			if (left) {
				cookie.value ||= left;
				write(name, null);
			}
		}
		return cookie;
	}

	if (import.meta.server) return ref(null);

	let token = stored.get(name);
	if (!token) {
		adoptCookie(name);
		const created = ref(read(name));
		stored.set(name, created);
		watch(created, (value) => write(name, value), { flush: "sync" });
		// A login or logout in another tab.
		window.addEventListener("storage", (event) => {
			if (event.key === name) created.value = event.newValue;
		});
		token = created;
	}
	return token;
};
