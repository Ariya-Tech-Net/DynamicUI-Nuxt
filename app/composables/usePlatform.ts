import { versionedApiUrl } from "@ariyatech/dynamic-ui/utils/apiVersion";
import { computed, type ComputedRef, type Ref } from "vue";
import { useNuxtApp, useRuntimeConfig, useState } from "#app";
import { platformIcon, platformFavicon, platformThemeColor, uiThemeName, withEncryption } from "@ariyatech/dynamic-ui";
import type { DynamicPlatform, DynamicTheme, UiThemeName } from "@ariyatech/dynamic-ui";
import { useDark } from "./useDark";
import { useEncryptionOptions } from "./useEncryptionOptions";

/**
 * The platform brand this app booted with (NUXT_INTEGRATION.md §11).
 *
 * `plugins/dynamic-platform.ts` fetches it once per app start and puts it in
 * `useState("dui-platform")`; this is the read side. It NEVER fetches — a
 * component that requested branding on its own would race the plugin, and on a
 * page with a sidebar and a splash it would do it twice.
 *
 *     const { name, icon } = usePlatform()
 *     <DuiSidebar :brand-name="sidebar.brandName || name" :logo="icon" />
 *
 * `icon` and `favicon` already follow the app's dark-mode state, so a consumer
 * never has to know that `iconDark` exists.
 *
 * ── Precedence (§11.5) ──────────────────────────────────────────────────────
 * `sidebar.brandName` / `sidebar.logo` stay AUTHORITATIVE where present: one app
 * can serve an admin panel and a customer portal that legitimately carry
 * different names and logos, and that is a per-portal decision the session
 * payload owns. The order is sidebar → platform → the host's own prop, and this
 * composable is only the middle link — it does not know about the other two, so
 * a caller ORs them in the order above.
 */
export interface UsePlatform {
	/** The raw payload, or null when nothing was served. */
	platform: Ref<DynamicPlatform | null>;
	name: ComputedRef<string | null>;
	/** The logo for the current colour scheme, validated for an `<img src>`. */
	icon: ComputedRef<string | null>;
	favicon: ComputedRef<string | null>;
	theme: ComputedRef<DynamicTheme | null>;
	/** The brand colour for the current mode, as a hex — for a non-CSS sink. */
	themeColor: ComputedRef<string | null>;
	/**
	 * The component look in effect (§11.11) — always a known name, the default when
	 * the server sent none. Read-only: the plugin already writes it onto `<html>`.
	 */
	uiTheme: ComputedRef<UiThemeName>;
	/** The public contact details (§11.12), or null when none were set. */
	contactEmail: ComputedRef<string | null>;
	contactPhone: ComputedRef<string | null>;
	contactAddress: ComputedRef<string | null>;
	contactHours: ComputedRef<string | null>;
	/**
	 * Re-request the platform endpoint and repaint.
	 *
	 * For a response that carried `refresh: "platform"` (§15) — an admin who
	 * just saved the theme should see the new brand without reloading, and the
	 * head injection is reactive, so replacing the state is all it takes.
	 *
	 * Fails open like the plugin does: a failed refresh keeps whatever brand is
	 * already on screen rather than blanking a working one.
	 */
	refresh: () => Promise<void>;
}

export const usePlatform = (): UsePlatform => {
	const platform = useState<DynamicPlatform | null>("dui-platform", () => null);
	const { isDark } = useDark();

	const refresh = async (): Promise<void> => {
		const cfg = ((useRuntimeConfig().public as any).dynamicUi ?? {}) as Record<string, string>;
		// Unset ⇒ the host has no platform endpoint; nothing to re-request.
		const url = versionedApiUrl(cfg.platformUrl || "", cfg.apiVersion);
		if (!url) return;
		const nuxtApp = useNuxtApp();
		const hostHttp = (nuxtApp as any).$dynamicUiHttp as
			| ((u: string, o?: any) => Promise<any>)
			| undefined;

		try {
			// Encrypted when a key is set (§17), the same as the plugin's first request.
			const encryption = useEncryptionOptions();
			const bareFetch = withEncryption(
				(u, o) => $fetch(u, {
					baseURL: /^https?:\/\//.test(u) ? undefined : cfg.apiBase || undefined,
					method: o?.method as any,
					query: o?.query,
					headers: o?.headers,
				}) as Promise<any>,
				() => ({ ...encryption(), baseURL: cfg.apiBase }),
			);
			const response = hostHttp ? await hostHttp(url) : await bareFetch(url);
			// Envelope or bare object, matching what the plugin accepts.
			const fresh = (response as any)?.platform ?? (response as any) ?? null;
			if (fresh) platform.value = fresh;
		}
		catch {
			// Fails open — see the docblock. A brand already painted stays.
		}
	};

	return {
		platform,
		refresh,
		name: computed(() => platform.value?.name || null),
		icon: computed(() => platformIcon(platform.value, isDark.value)),
		favicon: computed(() => platformFavicon(platform.value, isDark.value)),
		theme: computed(() => platform.value?.theme ?? null),
		themeColor: computed(() => platformThemeColor(platform.value?.theme, isDark.value)),
		uiTheme: computed(() => uiThemeName(platform.value?.uiTheme)),
		contactEmail: computed(() => platform.value?.contactEmail?.trim() || null),
		contactPhone: computed(() => platform.value?.contactPhone?.trim() || null),
		contactAddress: computed(() => platform.value?.contactAddress?.trim() || null),
		contactHours: computed(() => platform.value?.contactHours?.trim() || null),
	};
};
