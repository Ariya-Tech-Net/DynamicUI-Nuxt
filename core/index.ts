// ============================================================================
// dynamic-ui — schema-driven forms + server-driven tables (framework-agnostic)
//
// Install once with the host integrations, then import components/composables:
//   import { createDynamicUI } from '@ariyatech/dynamic-ui'
//   app.use(createDynamicUI({ http, t, notify, navigate, ... }))
//
// Nothing under core/ may import from a framework (`#app`, `#imports`,
// `useRuntimeConfig`, `NuxtLink`, …) — that is what keeps this usable from a
// plain Vue/Vite app. Host-specific values arrive through createDynamicUI().
// The Nuxt wiring lives one level up, in the layer's app/ directory.
// ============================================================================

// --- Plugin / dependency injection ---
export {
	createDynamicUI,
	useDynamicUi,
	DYNAMIC_UI_KEY,
} from "./context";
export type {
	DynamicUiServices,
	DynamicUiContext,
	DynamicUiConfig,
	DynamicUiHttp,
	DynamicUiHttpOptions,
	DynamicUiNotifier,
} from "./context";

// --- Form components ---
export { default as BaseButton } from "./components/form/BaseButton.vue";
export { default as BaseInput } from "./components/form/BaseInput.vue";
export { default as BaseSelect } from "./components/form/BaseSelect.vue";
export { default as BaseToggle } from "./components/form/BaseToggle.vue";
export { default as BaseColorSelector } from "./components/form/BaseColorSelector.vue";
export { default as BaseImageInput } from "./components/form/BaseImageInput.vue";
// Generic file picker for `type: "file"` — BaseImageInput's sibling, without the
// image-only filter that made a `file` field reject everything else.
export { default as BaseFileInput } from "./components/form/BaseFileInput.vue";
export { default as BaseTextEditor } from "./components/form/BaseTextEditor.vue";
export { default as BaseMapInput } from "./components/form/BaseMapInput.vue";
export { default as BaseOrderableList } from "./components/form/BaseOrderableList.vue";
export { default as BaseRating } from "./components/form/BaseRating.vue";
export { default as BaseTagsInput } from "./components/form/BaseTagsInput.vue";
export { default as BaseRange } from "./components/form/BaseRange.vue";
export { default as BaseSignaturePad } from "./components/form/BaseSignaturePad.vue";
export { default as BasePhoneInput } from "./components/form/BasePhoneInput.vue";
export { default as BaseEmojiInput } from "./components/form/BaseEmojiInput.vue";
export { default as BaseListInput } from "./components/form/BaseListInput.vue";
export { default as DynamicFormInput } from "./components/form/DynamicFormInput.vue";
export { default as DynamicFormContainer } from "./components/form/DynamicFormContainer.vue";
export { default as DynamicFormComponent } from "./components/form/DynamicFormComponent.vue";
export { default as DynamicTabbedFormComponent } from "./components/form/DynamicTabbedFormComponent.vue";
// The "where do you want to go?" prompt shown after a save when the form's
// `redirectTo` is a LIST of destinations instead of one URL (§2.15).
export { default as RedirectChoiceModal } from "./components/form/RedirectChoiceModal.vue";
export { default as GoogleSignInButton } from "./components/form/GoogleSignInButton.vue";
export { default as FormPageTopButtons } from "./components/form/FormPageTopButtons.vue";
export { default as LanguagesTapSelector } from "./components/form/LanguagesTapSelector.vue";

// --- Table components ---
export { default as BaseTable } from "./components/table/BaseTable.vue";
export { default as BasePaginator } from "./components/table/BasePaginator.vue";
export { default as BaseFilters } from "./components/table/BaseFilters.vue";
export { default as DynamicTableRow } from "./components/table/DynamicTableRow.vue";
export { default as TableFilterModal } from "./components/table/TableFilterModal.vue";
export { default as DynamicDeleteModal } from "./components/table/DynamicDeleteModal.vue";
export { default as PageTitle } from "./components/table/PageTitle.vue";

// --- Cards components ---
// A cards view of a table: it reads the SAME `table_data`, so filters, sorting,
// pagination, export and row actions all keep working (NUXT_INTEGRATION.md §3.4).
// `DynamicCardGrid` is prop-for-prop compatible with `BaseTable` — swap the tag.
export { default as DynamicCardGrid } from "./components/cards/DynamicCardGrid.vue";
export { default as DynamicCard } from "./components/cards/DynamicCard.vue";

// --- Tree components ---
// Named `DynamicTreeComponent` (not `DynamicTree`) because `DynamicTree` is the
// schema TYPE exported below — same reason `DynamicShowComponent` is named that way.
export { default as DynamicTreeComponent } from "./components/tree/DynamicTreeComponent.vue";
export { TREE_CONTEXT } from "./components/tree/treeContext";
export type { TreeContext } from "./components/tree/treeContext";

// --- Show (read-only detail page) components ---
// Only the top-level component is public; the leaf renderers (ShowField,
// ShowKeyValueSection, …) are internal — note `ShowField` is also a TYPE name.
export { default as DynamicShowComponent } from "./components/show/DynamicShowComponent.vue";

// --- Dynamic page (server-resolved routes) ---
// ONE component for every page type the server can answer with (§10). The host
// stops owning a file per resource: a catch-all route asks the backend what a URL
// is, and this renders whatever came back — table, form, show, tree, cards or html.
export { default as DynamicPageComponent } from "./components/page/DynamicPageComponent.vue";
export { default as DynamicHtmlPage } from "./components/page/DynamicHtmlPage.vue";

// --- Dashboard components (§12) ---
// A server-composed dashboard: KPI tiles plus a 12-column widget grid of charts,
// leaderboards, static tables, calendars and server markup. Every chart is plain
// SVG/CSS — there is no charting dependency to install. `DynamicDashboardComponent`
// is the one a host renders; the rest are exported for a host that lays out its own
// dashboard but wants the same tiles and plots.
export { default as DynamicDashboardComponent } from "./components/dashboard/DynamicDashboardComponent.vue";
export { default as DashboardStatCard } from "./components/dashboard/DashboardStatCard.vue";
export { default as DashboardWidgetCard } from "./components/dashboard/DashboardWidgetCard.vue";
export { default as DashboardWidgetComponent } from "./components/dashboard/DashboardWidgetComponent.vue";
export { default as DashboardList } from "./components/dashboard/DashboardList.vue";
export { default as DashboardCalendar } from "./components/dashboard/DashboardCalendar.vue";
export { default as DashboardChart } from "./components/dashboard/charts/DashboardChart.vue";
export { default as DashboardLineChart } from "./components/dashboard/charts/DashboardLineChart.vue";
export { default as DashboardBarChart } from "./components/dashboard/charts/DashboardBarChart.vue";
export { default as DashboardArcChart } from "./components/dashboard/charts/DashboardArcChart.vue";

// --- Error page (§13) ---
// The branded 404 / 403 / 401 / 5xx screen. Presentational only: it emits
// `action` and lets the HOST redirect, because only the host knows where its
// login lives and which cookie holds that portal's token.
export { default as DynamicErrorPage } from "./components/page/DynamicErrorPage.vue";

// --- Shared base components ---
export { default as BaseBadge } from "./components/base/BaseBadge.vue";
export { default as BaseDivider } from "./components/base/BaseDivider.vue";
export { default as BaseErrorMessage } from "./components/base/BaseErrorMessage.vue";
export { default as BaseModal } from "./components/base/BaseModal.vue";
export { default as LucideIcon } from "./components/base/LucideIcon.vue";
export { default as DynamicCell } from "./components/base/DynamicCell.vue";
// Full-screen image viewer (zoom / rotate / pan / download) — shared by the image
// input and the `image` show field so "click to view" behaves the same everywhere.
export { default as ImageLightbox } from "./components/base/ImageLightbox.vue";
// Gold stars out of `max` — shared by the rating input, the `rating` cell and the
// `rating` show field, so 3-of-5 looks the same everywhere.
export { default as StarRating } from "./components/base/StarRating.vue";
// Presence dot (online/away/busy/offline, pinging) — what `->onlineStatus()` hangs
// beside a cell, show field, show-table column or show header.
export { default as OnlineStatusDot } from "./components/base/OnlineStatusDot.vue";
export type { OnlineStatus } from "./components/base/OnlineStatusDot.vue";
// App-start boot screen — render once at the host's root (app.vue) while it
// hydrates. See the component's own header comment for the `tone`/branding props.
export { default as AppSplash } from "./components/base/AppSplash.vue";

// --- Map components ---
// Unlike the rest of the library these read host config via the
// useGoogleMaps/useLeaflet composables below: `MapPicker`/`MapView` use the
// Google Maps JS API (needs a key), `MapPickerFree` is the keyless Leaflet/OSM
// fallback. Same `{ lat, lng }` v-model contract on the two pickers.
export { default as MapPicker } from "./components/map/MapPicker.vue";
export { default as MapView } from "./components/map/MapView.vue";
export { default as MapPickerFree } from "./components/map/MapPickerFree.vue";
export { default as MapViewFree } from "./components/map/MapViewFree.vue";
export { default as MapTracker } from "./components/map/MapTracker.vue";

// --- Notification components ---
export { default as NotificationList } from "./components/notification/NotificationList.vue";
export { default as NotificationsBell } from "./components/notification/NotificationsBell.vue";

// --- Support tickets (§16) ---
// Both sides of a ticket conversation, for any portal: the owner's inbox and
// create form, and the thread (owner or agent — the server's `permissions` decide
// which controls appear). Each takes the portal's base path (`api="customer/tickets"`)
// and fetches through the host's HTTP adapter. The agent INBOX is not here: it is a
// dynamic page (a §3 table) the backend resolves at `dynamic-ui.tickets.page.path`.
export { default as TicketList } from "./components/tickets/TicketList.vue";
export { default as TicketCreateForm } from "./components/tickets/TicketCreateForm.vue";
export { default as TicketThread } from "./components/tickets/TicketThread.vue";
export { default as TicketComposer } from "./components/tickets/TicketComposer.vue";
export { default as TicketBadge } from "./components/tickets/TicketBadge.vue";
export { useTicketsApi, safeTicketLink, subjectFromSpeech } from "./composables/useTicketsApi";
export type { TicketsApi } from "./composables/useTicketsApi";

// --- Voice input ---
// Dictation in Arabic / English (browser Web Speech API) and Kurdish (recorded and
// sent to the backend's transcribe endpoint). `VoiceInputButton` is the mic +
// language picker; BaseInput shows it for a field the schema marked `->voice()`.
export { default as VoiceInputButton } from "./components/form/VoiceInputButton.vue";
export {
	useVoiceInput,
	voiceLanguages,
	mergeVoiceSettings,
	appendDictation,
	mergeDictationSegments,
	browserDictationSupported,
	recordingSupported,
	DEFAULT_VOICE_LANGUAGES,
} from "./composables/useVoiceInput";
export type {
	VoiceEngine,
	VoiceStatus,
	VoiceError,
	VoiceSettings,
	VoiceLanguage,
	DictationResult,
} from "./composables/useVoiceInput";

// --- Composables ---
export { useDynamicForm } from "./composables/useDynamicForm";
export { useFormDataConverter } from "./composables/useFormDataConverter";
export { useTableData, watchTableFilters } from "./composables/useTableData";
export { useDragOrder } from "./composables/useDragOrder";
export type { DropPosition, DropTarget, UseDragOrderOptions } from "./composables/useDragOrder";
export { useDynamicShow, SHOW_ACTION, SHOW_REFRESH } from "./composables/useDynamicShow";
export { useDynamicPage } from "./composables/useDynamicPage";
export type { DynamicPageQuery } from "./composables/useDynamicPage";
export { useTableExport } from "./composables/useTableExport";
export { useInputValidator } from "./composables/useInputValidator";
export { useModal } from "./composables/useModal";
export { useGoogleMaps, parseLatLng } from "./composables/useGoogleMaps";
export { useLeaflet } from "./composables/useLeaflet";

// --- Utils ---
export { extractLaravelErrors } from "./utils/extractLaravelErrors";
export { encryptionHooks, withEncryption } from "./utils/payloadCipher";
export type { EncryptionOptionsSource, WithEncryptionOptions } from "./utils/payloadCipher";
export { useTableDensity } from "./composables/useTableDensity";
export type { TableDensity } from "./composables/useTableDensity";
export { formatDate, formatDateFull, formatDateMedium, formatNumber, formatRelative, intlLocale, isZeroValue, parseDate } from "./utils/formatDate";
export { BUILT_IN_MESSAGES, builtInLanguage } from "./i18n/builtInMessages";
export type { BuiltInLanguage } from "./i18n/builtInMessages";
export { notificationLink, isExternalNotificationLink } from "./utils/notificationLink";
// Cell rendering, shared by table rows / cards / tree nodes.
export {
	badgeStyle,
	brParts,
	buildRowLink,
	getActions,
	isExternalLink,
	linkTemplate,
	toInternalPath,
} from "./utils/columnCell";
// Server-authored markup for an `html` page (§10), allowlist-sanitized before it
// reaches a v-html sink — the same validate-don't-interpolate rule as the two below.
export { sanitizeHtml } from "./utils/sanitizeHtml";
// Rows + paging meta out of an `index` response, whichever of the three documented
// shapes it took (§4). Shared by the dynamic page's table and tree branches.
export { extractRows } from "./utils/pageRows";
export { actionClasses } from "./utils/actionClasses";
export type { ExtractedRows } from "./utils/pageRows";
// A validated page/form backdrop (hex colour or image URL) for the `style` sink.
export { backgroundStyle } from "./utils/background";
// A schema `icon` is either a Lucide name or an image URL (§6.0) — these decide
// which, rejecting anything that is neither.
export { iconImageSrc, iconLucideName } from "./utils/iconSource";
export { EAGER_ICONS, EAGER_ICON_NAMES, eagerIcon } from "./utils/eagerIcons";
export { loadIconModule } from "./utils/lazyIcons";

// Server-driven brand (§11): turns the platform payload's hex colours into the
// `--dui-*` hooks `assets/css/_theme.css` reads. Only validated shades are emitted,
// so an absent or malformed colour falls through to the built-in palette.
// A response's "re-fetch this afterwards" flag (§15) — the brand after a theme
// save, the sidebar after a permission change.
export { refreshTargets, wantsRefresh } from "./utils/appRefresh";
export type { AppRefreshTarget } from "./utils/appRefresh";
export { hexToChannels, themeCss, themeCssVars } from "./utils/brandTheme";
export type { ThemeTier } from "./utils/brandTheme";
// The shipped presets, and the `panel` default the layer paints into the
// `--dui-default-*` tier when a platform response carries no colours (§11.8).
export { DEFAULT_PANEL_THEME, THEME_PRESETS, themePreset, themePresetNames, themePresetOptions } from "./utils/themePresets";
export type { ThemePreset } from "./utils/themePresets";
// The component LOOK (inputs, buttons, tables) — independent of the colour preset
// above, chosen by the platform payload's `uiTheme` (§11.11).
export { DEFAULT_UI_THEME, UI_THEME_ATTRIBUTE, UI_THEME_PREVIEWS, UI_THEMES, uiThemeName } from "./utils/uiThemes";
export type { UiThemeName, UiThemePreview } from "./utils/uiThemes";
// Which logo/favicon/theme-colour applies in the current colour scheme (§11).
// One place, so the sidebar, the head injection and a host's own header agree.
export { platformFavicon, platformIcon, platformThemeColor } from "./utils/platformBrand";
// Chart maths, for a host drawing its own plots against the §12 payload.
export {
	alignSeries,
	arcSlices,
	areaPath,
	CHART_PALETTE,
	chartColor,
	colorAt,
	formatValue,
	plotPoints,
	smoothPath,
	valueBounds,
} from "./utils/chartGeometry";
export type { ArcSlice, PlotPoint, ValueBounds } from "./utils/chartGeometry";
// The open tab of a show page / tabbed form, carried in the URL hash — so a
// reload comes back to it and "Edit" opens the same tab (§6, §7).
export { initialTabKey, readTabHash, withTabHash, writeTabHash } from "./utils/tabHash";
// Flat rows (parent_id) → nested nodes, plus tree search and drop guards.
export { buildTree, collectIds, findNode, idsToDepth, isAncestor, searchTree } from "./utils/buildTree";
export type { TreeSearchResult } from "./utils/buildTree";

// --- Push notifications (FCM) --- (browser + Firebase; `firebase` is an
// optional peer dep, loaded dynamically only when these are called).
export {
	fcmToken,
	fcmPermission,
	notifications as fcmNotifications,
	unreadCount as fcmUnreadCount,
	addNotification,
	markAllRead,
	registerFcmSw,
	initFcmForeground,
	enableFcm,
	getFcmTokenIfPermitted,
} from "./utils/fcm";
export type { AppNotification } from "./utils/fcm";

// --- PWA install helpers ---
export {
	deferredInstallPrompt,
	isAppInstalled,
	isStandalone,
	isIos,
} from "./utils/pwaInstall";
export type { BeforeInstallPromptEvent } from "./utils/pwaInstall";

// --- Types --- (SelectInputOption comes from IDynamicForm to avoid a dup export)
export * from "./types/IDynamicForm";
export * from "./types/SearchableTable";
export * from "./types/DynamicShow";
export * from "./types/DynamicTree";
export * from "./types/DynamicPage";
export * from "./types/DynamicDashboard";
export * from "./types/DynamicSidebar";
export * from "./types/DynamicPlatform";
export * from "./types/AvailableLanguage";
export * from "./types/DynamicTicket";

// --- Shared components (NUXT_INTEGRATION.md §18) — same names, props and server
// shapes as the Flutter package's, so one API serves both renderers. ---
export { default as NetImage } from "./components/shared/NetImage.vue";
export { default as SkeletonBlock } from "./components/shared/SkeletonBlock.vue";
export { default as EmptyState } from "./components/shared/EmptyState.vue";
export { default as SectionHeader } from "./components/shared/SectionHeader.vue";
export { default as PillChip } from "./components/shared/PillChip.vue";
export { default as SegmentedControl } from "./components/shared/SegmentedControl.vue";
export { default as PriceTag } from "./components/shared/PriceTag.vue";
export { default as ReviewsSection } from "./components/shared/ReviewsSection.vue";
export { default as FavoriteButton } from "./components/shared/FavoriteButton.vue";
export { default as CountryFlagIcon } from "./components/shared/CountryFlagIcon.vue";
export { default as CountrySelect } from "./components/shared/CountrySelect.vue";
export { default as ConversationList } from "./components/shared/ConversationList.vue";
export { default as ChatThread } from "./components/shared/ChatThread.vue";
export { default as ChatComposer } from "./components/shared/ChatComposer.vue";
export { default as LegalDocument } from "./components/shared/LegalDocument.vue";
export { default as SupportWhatsApp } from "./components/shared/SupportWhatsApp.vue";
export { default as MaintenanceGate } from "./components/shared/MaintenanceGate.vue";
export { whatsappLink } from "./components/shared/whatsapp";
export { chatTime, chatDay, chatWhen } from "./components/shared/chatTime";
