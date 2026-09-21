import type { DynamicTheme, DynamicThemeShades } from "../types/DynamicPlatform";

// Turns a server-sent brand (NUXT_INTEGRATION.md §11) into the `--dui-*` hooks that
// `assets/css/_theme.css` reads.
//
// That stylesheet never SETS a hook, only reads one — `var(--dui-primary, 149 112 36)`.
// So a hook defined anywhere wins unconditionally, at any specificity, in any order,
// and an undefined hook falls through to the built-in palette. This file's whole job is
// to produce declarations for the shades the server actually sent, and NOTHING for the
// rest.
//
// That last part is the trap. `--dui-primary: ;` is not the same as leaving the hook
// undefined: an empty custom property makes `var()` substitute empty, the declaration
// becomes invalid at computed-value time, and the colour resolves to `unset` rather than
// to the fallback. A shade that fails validation must produce no declaration at all.

// The SAME hex rule `backgroundStyle()` and the `_row_color` row tint use. The payload
// is JSON a client can put anything into, and a colour lands in a `style` sink, so it is
// validated rather than trusted — and it is validated HERE, not re-derived per caller.
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** A validated hex, or null. Shorthand (`#fff`) is expanded to its 6-digit form. */
function normalizeHex(value: unknown): string | null {
	if (typeof value !== "string" || !HEX_COLOR.test(value)) {
		return null;
	}
	const hex = value.slice(1);
	return hex.length === 3
		? `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`.toLowerCase()
		: `#${hex.toLowerCase()}`;
}

/**
 * `"#f04888"` → `"240 72 136"`, or null when the input isn't a valid hex.
 *
 * Space-separated CHANNELS, not a colour: that is what lets Tailwind write
 * `rgb(var(--c-primary) / <alpha>)` and makes `bg-primary/10` work. A hex in that slot
 * silently produces no colour at all.
 */
export function hexToChannels(value: unknown): string | null {
	const hex = normalizeHex(value);
	if (!hex) {
		return null;
	}
	const n = parseInt(hex.slice(1), 16);
	return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** The hook names one shade feeds, per mode. `dark` prefixes every hook with `dark-`. */
const SHADE_HOOKS: Record<keyof DynamicThemeShades, { channels: string; hex: string[] }> = {
	primary: { channels: "primary", hex: ["svg-primary", "color-primary"] },
	primaryLight: { channels: "primary-light", hex: ["color-primary-light"] },
	// The stylesheet reads no `--dui-color-primary-dark`, so the dark shade feeds only
	// the channel hook. Inventing a hex hook here would define a variable nothing reads.
	primaryDark: { channels: "primary-dark", hex: [] },
	// The accent. It gets a hex twin because the places a secondary colour
	// actually lands — an inline SVG fill, a chart series — want a colour rather
	// than channels, which is the same reason `primary` has one.
	secondary: { channels: "secondary", hex: ["color-secondary"] },
};

function collect(
	shades: DynamicThemeShades | null | undefined,
	prefix: string,
	into: Record<string, string>,
): void {
	if (!shades) {
		return;
	}
	for (const key of Object.keys(SHADE_HOOKS) as (keyof DynamicThemeShades)[]) {
		const hex = normalizeHex(shades[key]);
		if (!hex) {
			continue; // no declaration — see the note at the top of this file
		}
		const hooks = SHADE_HOOKS[key];
		into[`--dui-${prefix}${hooks.channels}`] = hexToChannels(hex) as string;
		for (const name of hooks.hex) {
			into[`--dui-${prefix}${name}`] = hex;
		}
	}
}

/**
 * Which TIER a theme is written into (see the header of `assets/css/_theme.css`).
 *
 *   "brand"   → `--dui-*`          the tenant's brand, or the host's own CSS
 *   "default" → `--dui-default-*`  the package's default panel theme
 *
 * They are separate tiers so the default cannot outrank a host. Both are emitted
 * into the same injected `<style>`, and the stylesheet reads brand first — so an
 * app that has been branded for years does not silently change colour the day it
 * upgrades and starts receiving a default.
 */
export type ThemeTier = "brand" | "default";

const TIER_PREFIX: Record<ThemeTier, string> = {
	brand: "",
	default: "default-",
};

/**
 * The `--dui-*` declarations for a theme, as a plain map. Only validated shades appear.
 */
export function themeCssVars(
	theme: DynamicTheme | null | undefined,
	tier: ThemeTier = "brand",
): Record<string, string> {
	const vars: Record<string, string> = {};
	if (!theme) {
		return vars;
	}
	const prefix = TIER_PREFIX[tier] ?? "";
	collect(theme, prefix, vars);
	collect(theme.dark, `${prefix}dark-`, vars);
	return vars;
}

/**
 * The same, as a stylesheet — `""` when the server sent nothing usable.
 *
 * Everything lands on `:root`, the dark hooks included. Custom properties inherit and
 * the `.dark` rules only READ `--dui-dark-*`, so a second selector would buy nothing and
 * would reintroduce the specificity question the hook design exists to avoid.
 */
export function themeCss(
	theme: DynamicTheme | null | undefined,
	tier: ThemeTier = "brand",
): string {
	const vars = themeCssVars(theme, tier);
	const body = Object.entries(vars)
		.map(([name, value]) => `${name}:${value}`)
		.join(";");

	return body ? `:root{${body}}` : "";
}
