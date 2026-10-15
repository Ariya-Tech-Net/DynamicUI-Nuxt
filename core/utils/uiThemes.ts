// The UI THEMES — the component look of inputs, forms, buttons and tables
// (NUXT_INTEGRATION.md §11.11).
//
// Not to be confused with the colour PRESETS in `themePresets.ts`. A preset decides
// which colours the panel is painted in; a UI theme decides the SHAPE of what is
// painted — outlined vs filled fields, floating labels, radii, the table header's
// treatment. The two are independent on purpose: every theme reads its colours from
// the same `primary` / `secondary` channels, so any look works in any palette, and an
// operator changing one never has to revisit the other.
//
// ── Where the choice comes from ────────────────────────────────────────────────
// The SERVER only: `uiTheme` on the platform payload (§11), which the ui-settings
// screen writes. There is deliberately no env var — the look is a per-tenant
// decision an admin makes at runtime, not a deploy-time one, and a second source would
// only raise the question of which of the two wins.
//
// ── How it is applied ──────────────────────────────────────────────────────────
// One attribute, `data-dui-ui="<name>"`, on `<html>`. Every theme file scopes its
// rules under `:where([data-dui-ui="<name>"])`, so all of them ship in one stylesheet
// and switching is an attribute write — no rebuild, no stylesheet swap, and no flash,
// because the Nuxt plugin sets the attribute during SSR. `:where()` keeps the scope at
// ZERO specificity: a theme rule weighs exactly what the unscoped rule did before
// 1.20.0, so every utility a component layers on top (`pe-11`, `!py-1`) still wins.
//
// The default theme also matches when the attribute is ABSENT, so a plain Vue app
// that never runs the plugin renders exactly as it always has.
//
// Mirrored by `DynamicPlatform::UI_THEMES` in the PHP half (the settings picker needs
// the list); a slug added here must be added there, or the picker cannot offer it.

/** The slugs, in display order. The first is the default. */
export const UI_THEMES = ["vibrant", "soft", "minimal", "material", "laravel", "shadcn", "fluent"] as const;

export type UiThemeName = (typeof UI_THEMES)[number];

/** What an unset or unknown `uiTheme` resolves to — the look every release before 1.20.0 had. */
export const DEFAULT_UI_THEME: UiThemeName = "vibrant";

/** The `<html>` attribute the theme files are scoped under. */
export const UI_THEME_ATTRIBUTE = "data-dui-ui";

/**
 * A server value as a theme name — ALWAYS one of `UI_THEMES`.
 *
 * Validated rather than passed through, even though the sink is an attribute value
 * (which Vue escapes): an unknown name would match no theme file and leave every
 * input, button and table completely unstyled, which is a far worse failure than a
 * typo falling back to the default look. Case and whitespace are forgiven for the
 * same reason a settings row is hand-edited sometimes.
 */
export function uiThemeName(value: unknown): UiThemeName {
	if (typeof value !== "string") return DEFAULT_UI_THEME;
	const name = value.trim().toLowerCase();
	return (UI_THEMES as readonly string[]).includes(name) ? (name as UiThemeName) : DEFAULT_UI_THEME;
}

/**
 * What a theme LOOKS like, reduced to the handful of traits that tell the themes apart
 * at thumbnail size — for the picker's preview cards (`display: "ui-theme"`, §2.2).
 *
 * A live preview isn't possible: every theme matches on the `<html>` attribute through
 * `:where()`, so nesting `data-dui-ui="material"` inside a vibrant page would match BOTH
 * themes at equal weight and the stylesheet order would decide. So the cards draw a
 * schematic from these numbers instead. Keep them in step with the theme files.
 */
export interface UiThemePreview {
	/** Field and card corner radius, px. */
	radius: number;
	/** outlined: a box; filled: tinted with a bottom line (Material); stroke: a box whose bottom edge is darker (Fluent). */
	field: "outlined" | "filled" | "stroke";
	/** Field border width, px. */
	border: number;
	/** pill: fully round; otherwise the button uses `radius`. */
	button: "pill" | "rounded";
	/** The primary button is a gradient (vibrant) instead of a flat fill. */
	gradient?: boolean;
	/** Button labels are UPPERCASE with wide tracking (Laravel). */
	upper?: boolean;
	/** The table header strip: tint = brand wash, gray = gray-50, plain = the surface. */
	header: "tint" | "gray" | "plain";
	/** The card sits on a soft shadow rather than a hairline. */
	shadow?: boolean;
}

export const UI_THEME_PREVIEWS: Record<UiThemeName, UiThemePreview> = {
	vibrant: { radius: 12, field: "outlined", border: 2, button: "rounded", gradient: true, header: "tint", shadow: true },
	soft: { radius: 12, field: "outlined", border: 1, button: "rounded", header: "gray", shadow: true },
	minimal: { radius: 6, field: "outlined", border: 1, button: "rounded", header: "plain" },
	material: { radius: 4, field: "filled", border: 1, button: "pill", header: "plain", shadow: true },
	laravel: { radius: 6, field: "outlined", border: 1, button: "rounded", upper: true, header: "gray", shadow: true },
	shadcn: { radius: 6, field: "outlined", border: 1, button: "rounded", header: "plain" },
	fluent: { radius: 4, field: "stroke", border: 1, button: "rounded", header: "plain", shadow: true },
};
