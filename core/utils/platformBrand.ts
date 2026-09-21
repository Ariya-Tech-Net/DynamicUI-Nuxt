// Resolving the platform payload into the things a screen actually needs
// (NUXT_INTEGRATION.md §11).
//
// Three small decisions that every consumer would otherwise make for itself, and
// get slightly differently: which logo applies in the current colour scheme,
// which favicon, and what colour the browser chrome should be. They live here so
// the sidebar, the splash, the head injection and a host's own header all agree
// — and so the `src` validation happens in exactly one place.

import type { DynamicPlatform, DynamicTheme } from "../types/DynamicPlatform";
import { iconImageSrc } from "./iconSource";

/**
 * The logo for the current mode: the dark variant when there is one and the app
 * is in dark mode, else the light one, else null.
 *
 * VALIDATED through `iconImageSrc()` — these are URLs from a JSON payload headed
 * for an `<img src>`, and the `//evil.host` and `javascript:` rules live in that
 * one function so they cannot drift (see CLAUDE.md).
 */
export function platformIcon(
	platform: DynamicPlatform | null | undefined,
	isDark = false,
): string | null {
	if (!platform) return null;
	// `||`, not `??`: a dark icon that fails validation must fall back to the
	// light one, and `iconImageSrc` reports that as null.
	return (isDark ? iconImageSrc(platform.iconDark) : null) || iconImageSrc(platform.icon);
}

/** The favicon for the current mode, same rules as {@see platformIcon}. */
export function platformFavicon(
	platform: DynamicPlatform | null | undefined,
	isDark = false,
): string | null {
	if (!platform) return null;
	return (
		(isDark ? iconImageSrc(platform.faviconDark) : null) || iconImageSrc(platform.favicon)
	);
}

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/**
 * The `<meta name="theme-color">` for a mode — the colour Android Chrome paints
 * the address bar and Safari the title bar with, and what an installed PWA uses
 * for its splash.
 *
 * Derived from the brand rather than being its own field, because a separate one
 * would immediately disagree with the brand it is meant to match, and nobody
 * notices a wrong theme-color until they install the app.
 *
 * Dark mode falls back through `dark.primary` → `primary`, mirroring the chain
 * the stylesheet applies to the same shades (§11.4), so this cannot say one
 * thing while the page says another.
 */
export function platformThemeColor(
	theme: DynamicTheme | null | undefined,
	isDark = false,
): string | null {
	if (!theme) return null;
	const candidate = isDark ? (theme.dark?.primary ?? theme.primary) : theme.primary;
	return typeof candidate === "string" && HEX_COLOR.test(candidate) ? candidate : null;
}
