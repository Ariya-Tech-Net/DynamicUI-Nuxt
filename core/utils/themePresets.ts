// The shipped brand presets, and the DEFAULT PANEL THEME (NUXT_INTEGRATION.md §11.8).
//
// Each preset is a complete light brand PLUS its dark-mode shades. The dark half
// is the reason these exist at all: a mid-tone brand chosen to read as text on a
// white panel is usually too dark to read on a near-black one, and the stylesheet
// can chain a light brand into dark mode but cannot lighten it. A tenant who
// picked one colour gets the chain; a preset is the package asserting a PAIR.
//
// These are duplicated in the PHP half (`DynamicTheme::PRESETS`) on purpose — a
// backend that offers a preset picker needs the hexes to draw the swatches, and
// fetching them from the frontend to render a settings form would be absurd. The
// two copies must stay in step; they are covered by a test on the PHP side and
// named in §11.8 on both.

import type { DynamicTheme } from "../types/DynamicPlatform";

export const THEME_PRESETS: Record<string, DynamicTheme> = {
	// The default. Indigo because it is the one hue that reads as "application
	// chrome" rather than as a statement — a panel that has never been branded
	// should look deliberate and anonymous, not like someone's brand guess.
	panel: {
		primary: "#4f46e5",
		primaryLight: "#818cf8",
		primaryDark: "#3730a3",
		dark: { primary: "#818cf8", primaryLight: "#a5b4fc", primaryDark: "#6366f1" },
	},
	emerald: {
		primary: "#059669",
		primaryLight: "#34d399",
		primaryDark: "#047857",
		dark: { primary: "#34d399", primaryLight: "#6ee7b7", primaryDark: "#10b981" },
	},
	blue: {
		primary: "#2563eb",
		primaryLight: "#60a5fa",
		primaryDark: "#1d4ed8",
		dark: { primary: "#60a5fa", primaryLight: "#93c5fd", primaryDark: "#3b82f6" },
	},
	violet: {
		primary: "#7c3aed",
		primaryLight: "#a78bfa",
		primaryDark: "#5b21b6",
		dark: { primary: "#a78bfa", primaryLight: "#c4b5fd", primaryDark: "#8b5cf6" },
	},
	rose: {
		primary: "#e11d48",
		primaryLight: "#fb7185",
		primaryDark: "#9f1239",
		dark: { primary: "#fb7185", primaryLight: "#fda4af", primaryDark: "#f43f5e" },
	},
	amber: {
		primary: "#b45309",
		primaryLight: "#f59e0b",
		primaryDark: "#92400e",
		dark: { primary: "#fbbf24", primaryLight: "#fcd34d", primaryDark: "#f59e0b" },
	},
	slate: {
		primary: "#475569",
		primaryLight: "#94a3b8",
		primaryDark: "#1e293b",
		dark: { primary: "#94a3b8", primaryLight: "#cbd5e1", primaryDark: "#64748b" },
	},
	teal: {
		primary: "#0d9488",
		primaryLight: "#2dd4bf",
		primaryDark: "#115e59",
		dark: { primary: "#2dd4bf", primaryLight: "#5eead4", primaryDark: "#14b8a6" },
	},
};

/** The preset painted into the `--dui-default-*` tier when nothing else says otherwise. */
export const DEFAULT_PANEL_THEME = "panel";

/**
 * A preset by name, or null.
 *
 * Null rather than a throw or a silent fallback to `panel`: the name normally
 * comes from an env var or a settings row, and the caller is a plugin whose
 * whole contract is to fail open. Turning the default off is also a legitimate
 * thing to ask for — `""` means "leave the legacy palette alone" — and that has
 * to be distinguishable from a typo, which is what null lets the caller decide.
 */
export function themePreset(name: string | null | undefined): DynamicTheme | null {
	if (!name || typeof name !== "string") return null;
	return THEME_PRESETS[name.toLowerCase()] ?? null;
}

/** The names a settings screen can offer. */
export function themePresetNames(): string[] {
	return Object.keys(THEME_PRESETS);
}
