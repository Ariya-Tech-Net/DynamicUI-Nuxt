// Types for schema-driven sidebar navigation — the `DynamicSidebar` contract.
// See NUXT_INTEGRATION.md §9.

export interface SidebarNavItem {
	to: string;
	/** i18n message key, or a plain label rendered verbatim. */
	label: string;
	/** Lucide icon name (string from PHP) or a Vue component reference. */
	icon?: string;
	/** Use exact-active matching (e.g. the overview / home link). */
	exact?: boolean;
	/** Count badge (unread, pending, …). */
	badge?: number;
	/** Sub-items — turns this item into a collapsible group. */
	children?: SidebarNavItem[];
}

export interface DynamicSidebar {
	brandName: string;
	home: string;
	logo?: string;
	variant?: "panel" | "account";
	nav: SidebarNavItem[];
}

/**
 * The signed-in user, as the session request returns them.
 *
 * Only the three fields `<DuiSidebar>` renders are named; the index signature is
 * deliberate, because this object is the HOST's user — it carries an id, a role, a
 * branch, whatever that app has — and narrowing it here would force every host to
 * cast to read its own fields.
 */
export interface DynamicSessionUser {
	name: string;
	email?: string;
	avatar?: string;
	[key: string]: any;
}

/**
 * What the SESSION request answers with (§9.6): the profile / `check-login-status`
 * call, which returns the user and the nav TOGETHER.
 *
 * They arrive together because the nav IS the permission set — which sections a user
 * may reach is decided by the same check that decided they are signed in at all. Two
 * endpoints can disagree, and the window where they do is a sidebar advertising a
 * section the API will refuse.
 *
 * `user: null` is a signed-out answer, and it takes the sidebar with it — so there is
 * no path where a stale nav outlives the session.
 */
export interface IDynamicSessionResponse {
	user: DynamicSessionUser | null;
	sidebar: DynamicSidebar;
}

/**
 * @deprecated The sidebar has no endpoint of its own — it ships on the session
 * request (§9.6), so {@link IDynamicSessionResponse} is the shape to read. Kept
 * because this is a published export and removing it would break a host that
 * imported it; a payload shaped like this still parses as the `sidebar` half.
 */
export interface IDynamicSidebarResponse {
	sidebar: DynamicSidebar;
}
