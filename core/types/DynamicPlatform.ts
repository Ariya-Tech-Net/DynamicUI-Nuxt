// The platform's identity and brand, served from ONE public endpoint
// (NUXT_INTEGRATION.md §11).
//
// Deliberately NOT part of the session request (§9.6): the login screen has to be
// branded before a session exists, and branding is per-TENANT where the session is
// per-USER — so this response is cacheable in a way session data never is.
//
// Every key is optional. Absent means "fall back", and the fallbacks are real: the
// `--dui-*` hooks in `assets/css/_theme.css` already resolve to a built-in palette when
// undefined, and `<AppSplash>` / `<DuiSidebar>` already take their name and logo as
// props. Nothing here is required for the app to render.

/** One mode's shades. Each is a hex colour; the frontend derives what the CSS needs. */
export interface DynamicThemeShades {
	/** The brand colour. Drives `--dui-primary`, `--dui-svg-primary`, `--dui-color-primary`. */
	primary?: string | null;
	primaryLight?: string | null;
	primaryDark?: string | null;
	/**
	 * The accent beside the brand — a secondary action, a chart's second series.
	 *
	 * Feeds `--dui-secondary` / `--dui-color-secondary`, which `_theme.css`
	 * chains into `--c-secondary` exactly as it does the primary, so Tailwind's
	 * `bg-secondary/10` works the same way.
	 */
	secondary?: string | null;
}

export interface DynamicTheme extends DynamicThemeShades {
	/**
	 * Dark-mode overrides. Supply these ONLY to diverge from the light brand — the
	 * stylesheet already chains `--dui-dark-primary` → `--dui-primary` → the built-in
	 * fallback, so a single light brand themes both modes on its own.
	 */
	dark?: DynamicThemeShades | null;
}

export interface DynamicPlatform {
	/** Platform name. The tenant-wide default beneath `sidebar.brandName` (§9.2). */
	name?: string | null;
	/** App logo — the splash mark and the sidebar brand, beneath `sidebar.logo`. */
	icon?: string | null;
	/**
	 * A logo for DARK mode. Absent ⇒ `icon` is used in both.
	 *
	 * A field rather than something derived, because a raster logo cannot be: the
	 * stylesheet can chain a light brand COLOUR into dark mode (§11.4), but a
	 * wordmark exported as dark ink on transparent is simply invisible on a
	 * near-black sidebar, and the usual workaround — a white plate behind it —
	 * puts a bright rectangle in the quietest corner of a dark panel.
	 */
	iconDark?: string | null;
	/** Browser-tab icon. */
	favicon?: string | null;
	/**
	 * A favicon for dark mode. Absent ⇒ `favicon`.
	 *
	 * Swapped with the APP's colour scheme, not the operating system's — that is
	 * the one the frontend can observe, and a light OS running the panel in dark
	 * mode is the common case this exists for.
	 */
	faviconDark?: string | null;
	/** Brand colours, mapped onto the `--dui-*` hooks. */
	theme?: DynamicTheme | null;
	/**
	 * The component look — inputs, buttons, tables (§11.11). One of `UI_THEMES`
	 * (`vibrant`, `soft`, `minimal`, `material`, `laravel`, `shadcn`, `fluent`).
	 *
	 * Independent of `theme`: that picks the colours, this picks the shape, and any
	 * look is painted in any palette. Absent or unknown ⇒ `vibrant`, the look every
	 * release before 1.20.0 had. Server-only on purpose — there is no env var for it.
	 */
	uiTheme?: string | null;
	/**
	 * How a visitor reaches the platform (§11.12) — display strings for a footer, a
	 * help page, a login screen's "contact us". Absent when the admin left them blank,
	 * so a host keeps its own fallback rather than rendering an empty `mailto:`.
	 */
	contactEmail?: string | null;
	contactPhone?: string | null;
	/** Street / postal address and support hours, from 1.26.0 (§11.12). */
	contactAddress?: string | null;
	contactHours?: string | null;
	/**
	 * What to encrypt (§17.9), chosen on the settings screen. Sent only while the backend
	 * has a key, and it holds nothing secret. Absent: text on, the rest off.
	 */
	encryption?: { text?: boolean; multipart?: boolean; hidePaths?: boolean } | null;
	/**
	 * The dashboard's server-status card (§12.11): the endpoint `<DuiServerStatus>` polls
	 * and how often, in seconds. Present only while the ui-settings switch is on.
	 */
	serverStatus?: { url: string; interval?: number } | null;
}

export interface IDynamicPlatformResponse {
	platform: DynamicPlatform;
}
