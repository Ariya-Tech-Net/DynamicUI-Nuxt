// The shipped brand presets, and the DEFAULT PANEL THEME (NUXT_INTEGRATION.md §11.8).
//
// Ten named palettes. Each sets all FOUR theme colours — primary, its light and
// deep shades, and the secondary accent — in both modes, which is the whole
// point: picking "Light Blue" should finish the job, not leave an operator to
// choose three more hexes that go with it.
//
// The dark half is why these exist at all: a mid-tone brand chosen to read as
// text on a white panel is usually too dark to read on a near-black one, and the
// stylesheet can chain a light brand into dark mode but cannot lighten it.
//
// The SLUG is stored and the LABEL is shown. Keeping them separate is what lets
// a display name change without migrating a settings column — `emerald` reads as
// "Forest Green" today and every tenant that picked it keeps working if that
// wording changes tomorrow.
//
// These are duplicated in the PHP half (`DynamicTheme::PRESETS`) on purpose: a
// backend that offers a picker needs the hexes to draw the swatches, and
// fetching them from the frontend to render a settings form would be absurd. The
// two copies must stay in step; they are named in §11.8 on both sides.

import type { DynamicTheme } from "../types/DynamicPlatform";

/** A preset: what a picker shows, and what it applies. */
export interface ThemePreset {
	/** Stored value. */
	slug: string;
	/** Shown in the picker. */
	label: string;
	theme: DynamicTheme;
}

export const THEME_PRESETS: Record<string, ThemePreset> = {
	// The default. Indigo because it is the one hue that reads as "application
	// chrome" rather than as a statement — a panel that has never been branded
	// should look deliberate and anonymous, not like someone's brand guess.
	panel: {
		slug: "panel",
		label: "Indigo Panel",
		theme: {
			primary: "#4f46e5", primaryLight: "#818cf8", primaryDark: "#3730a3", secondary: "#06b6d4",
			dark: { primary: "#818cf8", primaryLight: "#a5b4fc", primaryDark: "#6366f1", secondary: "#22d3ee" },
		},
	},
	"light-blue": {
		slug: "light-blue",
		label: "Light Blue",
		theme: {
			primary: "#0284c7", primaryLight: "#38bdf8", primaryDark: "#075985", secondary: "#14b8a6",
			dark: { primary: "#38bdf8", primaryLight: "#7dd3fc", primaryDark: "#0ea5e9", secondary: "#2dd4bf" },
		},
	},
	blue: {
		slug: "blue",
		label: "Deep Ocean",
		theme: {
			primary: "#2563eb", primaryLight: "#60a5fa", primaryDark: "#1d4ed8", secondary: "#0891b2",
			dark: { primary: "#60a5fa", primaryLight: "#93c5fd", primaryDark: "#3b82f6", secondary: "#22d3ee" },
		},
	},
	emerald: {
		slug: "emerald",
		label: "Forest Green",
		theme: {
			primary: "#059669", primaryLight: "#34d399", primaryDark: "#047857", secondary: "#65a30d",
			dark: { primary: "#34d399", primaryLight: "#6ee7b7", primaryDark: "#10b981", secondary: "#a3e635" },
		},
	},
	teal: {
		slug: "teal",
		label: "Mint",
		theme: {
			primary: "#0d9488", primaryLight: "#2dd4bf", primaryDark: "#115e59", secondary: "#0ea5e9",
			dark: { primary: "#2dd4bf", primaryLight: "#5eead4", primaryDark: "#14b8a6", secondary: "#38bdf8" },
		},
	},
	amber: {
		slug: "amber",
		label: "Sunset",
		theme: {
			primary: "#b45309", primaryLight: "#f59e0b", primaryDark: "#92400e", secondary: "#ea580c",
			dark: { primary: "#fbbf24", primaryLight: "#fcd34d", primaryDark: "#f59e0b", secondary: "#fb923c" },
		},
	},
	crimson: {
		slug: "crimson",
		label: "Crimson",
		theme: {
			primary: "#dc2626", primaryLight: "#f87171", primaryDark: "#991b1b", secondary: "#f59e0b",
			dark: { primary: "#f87171", primaryLight: "#fca5a5", primaryDark: "#ef4444", secondary: "#fbbf24" },
		},
	},
	rose: {
		slug: "rose",
		label: "Rose",
		theme: {
			primary: "#e11d48", primaryLight: "#fb7185", primaryDark: "#9f1239", secondary: "#d946ef",
			dark: { primary: "#fb7185", primaryLight: "#fda4af", primaryDark: "#f43f5e", secondary: "#e879f9" },
		},
	},
	violet: {
		slug: "violet",
		label: "Plum",
		theme: {
			primary: "#7c3aed", primaryLight: "#a78bfa", primaryDark: "#5b21b6", secondary: "#ec4899",
			dark: { primary: "#a78bfa", primaryLight: "#c4b5fd", primaryDark: "#8b5cf6", secondary: "#f472b6" },
		},
	},
	slate: {
		slug: "slate",
		label: "Graphite",
		theme: {
			primary: "#475569", primaryLight: "#94a3b8", primaryDark: "#1e293b", secondary: "#0ea5e9",
			dark: { primary: "#94a3b8", primaryLight: "#cbd5e1", primaryDark: "#64748b", secondary: "#38bdf8" },
		},
	},
};

/** The preset painted into the `--dui-default-*` tier when nothing else says otherwise. */
export const DEFAULT_PANEL_THEME = "panel";

/**
 * A preset's theme by slug, or null.
 *
 * Null rather than a throw or a silent fallback to `panel`: the name normally
 * comes from an env var or a settings row, and the caller is a plugin whose
 * whole contract is to fail open. Turning the default off is also a legitimate
 * thing to ask for — `""` means "leave the legacy palette alone" — and that has
 * to be distinguishable from a typo, which is what null lets the caller decide.
 */
export function themePreset(name: string | null | undefined): DynamicTheme | null {
	if (!name || typeof name !== "string") return null;
	return THEME_PRESETS[name.toLowerCase()]?.theme ?? null;
}

/** The slugs, in display order. */
export function themePresetNames(): string[] {
	return Object.keys(THEME_PRESETS);
}

/**
 * The presets as picker options — `[{ value, label, swatch }]`, where `swatch`
 * is the four light colours so a select can show the palette rather than just
 * its name.
 */
export function themePresetOptions(): Array<{
	value: string;
	label: string;
	swatch: string[];
}> {
	return Object.values(THEME_PRESETS).map((preset) => ({
		value: preset.slug,
		label: preset.label,
		swatch: [
			preset.theme.primary,
			preset.theme.primaryLight,
			preset.theme.primaryDark,
			preset.theme.secondary,
		].filter((hex): hex is string => typeof hex === "string"),
	}));
}
