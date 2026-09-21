import { computed, type ComputedRef, type Ref } from "vue";
import { useState } from "#app";
import { platformIcon, platformFavicon, platformThemeColor } from "@ariyatech/dynamic-ui";
import type { DynamicPlatform, DynamicTheme } from "@ariyatech/dynamic-ui";
import { useDark } from "./useDark";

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
}

export const usePlatform = (): UsePlatform => {
	const platform = useState<DynamicPlatform | null>("dui-platform", () => null);
	const { isDark } = useDark();

	return {
		platform,
		name: computed(() => platform.value?.name || null),
		icon: computed(() => platformIcon(platform.value, isDark.value)),
		favicon: computed(() => platformFavicon(platform.value, isDark.value)),
		theme: computed(() => platform.value?.theme ?? null),
		themeColor: computed(() => platformThemeColor(platform.value?.theme, isDark.value)),
	};
};
