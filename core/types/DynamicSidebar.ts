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

export interface IDynamicSidebarResponse {
	sidebar: DynamicSidebar;
}
