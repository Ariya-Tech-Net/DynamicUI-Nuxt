<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { ImageIcon, LoaderCircleIcon, UploadCloudIcon } from "lucide-vue-next";
import BaseBadge from "./BaseBadge.vue";
import CellActions from "./CellActions.vue";
import ImageLightbox from "./ImageLightbox.vue";
import StarRating from "./StarRating.vue";
import DateInput from "../form/DateInput.vue";
import OnlineStatusDot from "./OnlineStatusDot.vue";
import type { ColumnAction, TableColumn } from "../../types/SearchableTable";
import { ROW_ACTION_DONE } from "../../types/SearchableTable";
import type { SelectInputOption } from "../../types/IDynamicForm";
import { useDynamicUi } from "../../context";
import { useFormDataConverter } from "../../composables/useFormDataConverter";
import { iconImageSrc } from "../../utils/iconSource";
import { formatDateFull, formatNumber, formatRelative, isZeroValue, parseDate } from "../../utils/formatDate";
import {
	badgeStyle,
	brParts,
	buildRowLink,
	getActions,
	isExternalLink,
	linkTemplate,
	toInternalPath,
	clipText,
} from "../../utils/columnCell";

// One column's value, rendered for one entity, dispatched on `display_type`
// (NUXT_INTEGRATION.md §3.1). This is the whole schema-driven cell contract in a
// single place: a table row wraps it in a <td>, a card puts it in a field slot, a
// tree node puts it on the node line. Adding a display_type means editing this
// file only, and all three views gain it at once.
//
// It renders the VALUE, not the cell chrome — no <td>, no padding — so each view
// owns its own layout.
const props = defineProps<{
	entity: Record<string, any>;
	column: TableColumn;
	/**
	 * Inline editing (§3.5). When the table declares an `editableUrl` and this column
	 * is `editable`, the cell becomes an editor on click and POSTs
	 * `{ id, column, value }` here on commit.
	 */
	editUrl?: string | null;
	/** Row key holding the id sent with an inline edit. */
	idKey?: string;
}>();

const emits = defineEmits(["dynamicEmit"]);

const { tr: t, navigate, formatDate, http, notify, config } = useDynamicUi();

// --- dates & numbers ----------------------------------------------------------
//
// A date reads as "3 days ago" while it is recent and as the host's formatted date
// after that, with the full stamp on hover — the relative form answers "how fresh is
// this?", which is usually why a list shows a date at all. A number is tabular (digits
// line up down the column), grouped for the locale, and a ZERO is muted: a column of
// mostly-zero order counts otherwise reads as a column of equally important values.
const locale = () => config?.locale;
const dateIso = () => parseDate(value())?.toISOString();
const dateTitle = () => formatDateFull(value(), locale());
const dateText = () => formatRelative(value(), locale()) ?? formatDate(value());
const numberText = () => formatNumber(value(), locale());
const isZero = () => isZeroValue(value());

// --- toggle (display_type "toggle") -------------------------------------------
//
// An interactive switch over the same boolean a `boolean` column shows as a pill.
//
// Persistence follows the pattern the library already uses for delete and for the
// tree's move: if the column carries a `linkAddress` template, the cell POSTs the
// new value there itself (`{ value }`), so a host gets a working toggle from the
// schema alone. With no template it emits `toggleChanged` and the host persists it.
//
// The flip is optimistic and REVERTED on failure — a switch that stays flipped after
// a failed request is the worst outcome: the user believes the change was saved.
//
// On success the endpoint may answer with `{ row: { … } }` and the whole row is adopted
// (§3.1.2), which is how a row's `_row_color` follows the switch that changed it.
const saving = ref(false);

/** The API's own message beats a generic one — it is specific AND already localised. */
const apiMessage = (err: any): string =>
	err?.data?.message ?? err?.response?._data?.message ?? err?.message ?? t("ui.error", "Something went wrong");

// --- inline editing (§3.5) ----------------------------------------------------
//
// The EDITOR is chosen from the column's `type` — the very thing that already tells
// the filter modal which control to build. So an editable select gets a dropdown off
// its own `allowed_values`, a date gets a date picker, a boolean gets a toggle. No
// new metadata: a column just says `editable`.
const editing = ref(false);
const draft = ref<any>(null);
/** What the editor was seeded with — the baseline the "did anything change?" test uses. */
const openedWith = ref<any>(null);

const canEdit = computed(() => !!props.editUrl && !!props.column.editable && !props.column.has_action);

const selectOptions = computed<SelectInputOption[]>(() => {
	const allowed = props.column.allowed_values;
	return allowed && allowed.type === "static" ? allowed.options ?? [] : [];
});

/**
 * The control actually rendered for a non-select column, decided when the editor OPENS
 * rather than from the column type alone — because it can fall BACK.
 *
 * `<input type="number">` and `<input type="date">` silently refuse a value they cannot
 * parse and render EMPTY. A price the row carries as `"1,200.00"`, a quantity as
 * `"12 kg"`, a date as an ISO timestamp or as `16/09/2026` — each opened a BLANK editor
 * over a cell that plainly had a value, so the only way to "edit" it was to retype it
 * from scratch (and a blur then committed the empty box over real data). Normalising
 * covers most of those; when even that can't produce something the native control
 * accepts, a plain text box that shows the value beats a picker that shows nothing.
 */
const editorType = ref<string>("text");

/** The editor element, so opening it can focus and select — see `startEdit`. */
const editorEl = ref<HTMLInputElement | HTMLSelectElement | null>(null);

/** A number the `number` input will actually display, or null if there isn't one. */
function numericDraft(value: any): string | null {
	if (value === null || value === undefined || value === "") {
		return null;
	}
	// Drop grouping separators and any unit/currency the API formatted in.
	const cleaned = String(value).replace(/[^0-9.eE+-]/g, "");
	return cleaned !== "" && Number.isFinite(Number(cleaned)) ? cleaned : null;
}

/** The same, for `<input type="date">`, which accepts ONLY `yyyy-MM-dd`. */
function dateDraft(value: any): string | null {
	if (!value) {
		return null;
	}
	const raw = String(value);

	// Already a date, or an ISO timestamp that starts with one.
	const iso = raw.match(/^(\d{4}-\d{2}-\d{2})/);
	if (iso) {
		return iso[1];
	}

	const parsed = new Date(raw);
	if (Number.isNaN(parsed.getTime())) {
		return null;
	}
	// LOCAL parts, not toISOString(): that converts to UTC, so an evening date in a
	// positive offset opens the picker on the following day.
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`;
}

/**
 * Focus the editor and select what is in it.
 *
 * Without this the editor opened unfocused: the user clicked the cell, got an input,
 * and had to click it AGAIN before typing. Selecting the text on top of that is the
 * spreadsheet contract — type to replace, arrow to edit — and it is also what makes it
 * obvious the old value is still there rather than gone.
 */
function focusEditor(): void {
	void nextTick(() => {
		if (dateEditor.value) {
			dateEditor.value.focus();
			dateEditor.value.select();
			return;
		}
		const el = editorEl.value;
		if (!el) {
			return;
		}
		el.focus();
		// `select()` is a no-op on date/number inputs and on a <select>; calling it
		// unconditionally is safe and keeps the branch out of here.
		(el as HTMLInputElement).select?.();
	});
}

const isSelect = computed(() => props.column.type === "select");

// A select column has TWO representations of the same cell, and they are not the same
// string: `search_key` holds the stored VALUE (0) and `display_key` holds the human
// TEXT ("ALL"). The dropdown works in values; the cell renders text.
//
// Conflating them is what blanked the cell: writing the chosen value ("0") into
// display_key made the row render "0" — or nothing, when no option text matched.
// So the two keys are resolved and written SEPARATELY throughout.
const optionByValue = (v: any) =>
	selectOptions.value.find((o) => String(o.value) === String(v));
const optionByText = (txt: any) =>
	selectOptions.value.find((o) => String(o.text ?? o.value) === String(txt));

/** The current cell as a VALUE (what the dropdown must pre-select, and what we POST). */
const currentValue = (): any => {
	const column = props.column;
	if (!isSelect.value) {
		return props.entity[column.display_key];
	}
	// Prefer the raw value if the row carries it under search_key…
	const raw = props.entity[column.search_key];
	if (raw !== undefined && raw !== null && optionByValue(raw)) {
		return raw;
	}
	// …otherwise recover it from the text the cell is showing.
	return optionByText(props.entity[column.display_key])?.value ?? raw ?? null;
};

function startEdit() {
	if (!canEdit.value || saving.value) {
		return;
	}

	// An image column edits through a file picker, not a text box (§3.6).
	if (isImageCell.value) {
		pickImage();
		return;
	}

	const current = currentValue();

	if (isSelect.value) {
		// Snap the draft to the OPTION'S OWN value object, not merely something that
		// stringifies the same. `<select>` matches its options by identity, so a row
		// carrying "0" (string) against an option whose value is 0 (number) selects
		// nothing at all — the dropdown opens blank on a cell that plainly has a value.
		draft.value = optionByValue(current)?.value ?? current;
		openedWith.value = draft.value;
		editing.value = true;
		focusEditor();
		return;
	}

	// The editor OPENS ON THE CURRENT VALUE. It always meant to — what it lacked was a
	// value the native control would accept, so `number` and `date` cells came up empty.
	if (props.column.type === "number") {
		const numeric = numericDraft(current);
		editorType.value = numeric === null ? "text" : "number";
		draft.value = numeric ?? (current ?? "");
	}
	else if (props.column.type === "date") {
		const date = dateDraft(current);
		editorType.value = date === null ? "text" : "date";
		draft.value = date ?? (current ?? "");
	}
	else {
		editorType.value = "text";
		draft.value = current ?? "";
	}

	openedWith.value = draft.value;
	editing.value = true;
	focusEditor();
}

/** The date editor (DateInput), focused and selected on open like the plain input. */
const dateEditor = ref<{ focus: () => void; select: () => void } | null>(null);

/**
 * A date editor can report "done" more than once for one edit — a day picked from the
 * calendar, then Enter, then focus leaving — so only the first one commits.
 */
function commitDate(): void {
	if (editing.value) {
		void commitEdit(draft.value);
	}
}

function cancelEdit() {
	editing.value = false;
	draft.value = null;
	openedWith.value = null;
}

/** A JSON object, as opposed to an array or a scalar the API happened to return. */
const isPlainObject = (v: any): v is Record<string, any> =>
	!!v && typeof v === "object" && !Array.isArray(v);

/**
 * Fold a `{ row: {…} }` / `{ data: {…} }` response back into THIS row, and say whether
 * there was one.
 *
 * MERGED over the row, never substituted, so a partial payload can't blank the keys it
 * left out. Shared by every write this cell can make — a text edit, an image upload and
 * a toggle — because they all change the same thing: one cell of a row the server may
 * well have changed more of.
 *
 * That "more of" includes the row's own CHROME. A row carries its background under the
 * reserved `_row_color` key (§3.1.2), and the colour is usually derived from exactly the
 * kind of field a toggle flips — active/blocked, paid/unpaid, published/draft. Adopting
 * the response is what lets the tint follow the switch; without it the row kept the
 * colour of the state it had just left until something refetched the table.
 */
function adoptRow(res: any): boolean {
	if (!isPlainObject(res)) {
		return false;
	}
	const row = isPlainObject(res.row) ? res.row : (isPlainObject(res.data) ? res.data : null);
	if (!row) {
		return false;
	}
	Object.assign(props.entity, row);
	return true;
}

/**
 * Fold an edit response back into the row (§3.5), so the cell ends up showing what was
 * actually STORED rather than what was typed.
 *
 * This matters beyond tidiness: an endpoint is free to normalise the value (trim, round,
 * re-slug, clamp), and an edit routinely changes more of the row than the cell it
 * touched — a line total, a status, a stock count. The optimistic write knows none of
 * that, so without adopting the response the row silently disagrees with the database
 * until something refetches it.
 *
 * Three shapes, most specific first:
 *
 *   { row: {…} } / { data: {…} }  the whole updated row — MERGED over this one, never
 *                                 substituted, so a partial payload can't blank the
 *                                 keys it left out.
 *   { value, display? }           the stored value, and its rendered text when that
 *                                 isn't derivable from `allowed_values`.
 *   anything else                 nothing to adopt — the optimistic write stands.
 */
function applyEditResponse(res: any, searchKey: string, displayKey: string): void {
	if (!isPlainObject(res)) {
		return;
	}

	if (adoptRow(res)) {
		return;
	}

	if (!("value" in res)) {
		return;
	}

	const next = res.value;
	const display = "display" in res
		? res.display
		: (isSelect.value ? (optionByValue(next)?.text ?? next) : next);

	props.entity[displayKey] = display;
	if (searchKey && searchKey !== displayKey) {
		props.entity[searchKey] = next;
	}
}

/**
 * Persist one cell. Optimistic, and REVERTED on failure — a cell that keeps showing
 * the new value after a failed save is the worst outcome, because the user walks away
 * believing it stuck.
 */
async function commitEdit(next: any) {
	const column = props.column;
	const displayKey = column.display_key;
	const searchKey = column.search_key;

	const previousDisplay = props.entity[displayKey];
	const previousValue = props.entity[searchKey];

	editing.value = false;

	// Compare against what the editor OPENED with, not against the row's raw value.
	// Both matter: it compares VALUES rather than rendered text, so picking the option
	// whose text happens to equal the old text isn't mistaken for a change — and it
	// compares in the draft's own normalised shape, so a `number` cell the row carries
	// as "1,200.00" (seeded into the editor as "1200.00") isn't reported as edited, and
	// POSTed, every time someone clicks it and clicks away.
	if (String(next ?? "") === String(openedWith.value ?? "")) {
		return;
	}

	// The cell shows text, the backend stores the value. Write both.
	const display = isSelect.value ? (optionByValue(next)?.text ?? next) : next;
	props.entity[displayKey] = display;
	if (searchKey && searchKey !== displayKey) {
		props.entity[searchKey] = next;
	}

	const url = props.editUrl;
	if (!url) {
		return;
	}

	saving.value = true;
	try {
		const res: any = await http(url, {
			method: "POST",
			body: {
				id: props.entity[props.idKey ?? "id"],
				column: searchKey,
				value: next,   // always the VALUE, never the text
			},
		});
		applyEditResponse(res, searchKey, displayKey);
		notify.success(res?.message ?? t("ui.done", "Done"));
	}
	catch (err: any) {
		// Nothing was saved — restore BOTH keys, or the cell would keep showing the new
		// text over the old stored value.
		props.entity[displayKey] = previousDisplay;
		if (searchKey && searchKey !== displayKey) {
			props.entity[searchKey] = previousValue;
		}
		notify.error(apiMessage(err));
	}
	finally {
		saving.value = false;
	}
}

// --- image cells (§3.6) --------------------------------------------------------
//
// Dispatched on `display_type`, not `type` — the same split `toggle` and `rating`
// already use. It is what lets an image column keep a `string` type and therefore its
// ordinary filter control, and it means a backend needs nothing new to opt in: an
// existing column plus `display_type: "image"`.
const isImageCell = computed(() => props.column.display_type === "image");

// `->onlineStatus($status_key)` hangs a presence dot beside this cell's value — on the
// corner of its `image_key` avatar when there is one, else just before the value.
// Like the avatar it is an add-on to ANY column, never a column of its own, so a name
// reads "face + dot + name" in one cell (§3.1). A `has_action` column (a name that
// links to its show page) is the usual host for it, so it is NOT excluded: the dot and
// avatar render ahead of the action section, beside the link.
const hasStatus = computed(() => !!props.column.status_key);
const statusValue = computed(() => props.entity[props.column.status_key as string]);

// The row key holding the URL. `image_key` is the existing "thumbnail beside the
// value" opt-in and wins when set, so `->image('avatar_url')` keeps pointing at the
// field it always did; with no `image_key` the column's OWN value is the image.
const imageKey = computed(() => props.column.image_key || props.column.display_key);

// VALIDATED, never handed to `<img src>` raw — the row is JSON a client can put
// anything into. `iconImageSrc()` is the single place that decides what counts as an
// image source (§6.0), `//evil.host` rule included, so this must not grow its own regex.
const imageSrc = computed(() => iconImageSrc(props.entity[imageKey.value]));

const canEditImage = computed(() => canEdit.value && isImageCell.value);
/** A non-editable image is still worth opening full size, exactly as a show page's is. */
const canViewImage = computed(() => !canEditImage.value && !!imageSrc.value);

/**
 * The `image_key` avatar BESIDE a text value is an upload target (`image_editable`).
 *
 * Gated on its own flag, not on `editable`: that one is the VALUE's editor, and a
 * name column should take a new avatar without its name turning into a text box.
 * It still needs the table's `editableUrl`, the one endpoint every in-place write
 * goes to — this uploads there exactly as an image cell does, naming `image_key`
 * as the column, so a host that already accepted an avatar column accepts this.
 */
const canEditAvatar = computed(() =>
	!!props.editUrl
	&& !!props.column.image_editable
	&& !!props.column.image_key
	&& !isImageCell.value
	&& !props.column.has_action,
);

const fileInput = ref<HTMLInputElement | null>(null);
const lightboxOpen = ref(false);

const { toFormData } = useFormDataConverter();

function pickImage() {
	if (!(canEditImage.value || canEditAvatar.value) || saving.value) {
		return;
	}
	fileInput.value?.click();
}

function onImagePicked(event: Event) {
	const input = event.target as HTMLInputElement;
	const file = input.files?.[0];
	input.value = ""; // so re-picking the SAME file still fires `change`
	if (file) {
		void commitImage(file);
	}
}

/** The picked file as a base64 data URL — the optimistic preview. */
function readAsDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(file);
	});
}

/**
 * Upload one cell's image. Same contract as `commitEdit` — `{ id, column, value }`
 * to `editableUrl` — but sent as MULTIPART, because a JSON body silently drops a
 * `File`. That is the same encoding switch `useDynamicForm` makes for a form carrying
 * an upload, so the endpoint sees exactly the shape it already knows.
 *
 * The preview is a base64 data URL rather than an object URL: nothing has to be
 * revoked (and a revoke timed wrong blanks the cell), it stays a valid `src` if the
 * endpoint answers without one, and `iconImageSrc()` already accepts `data:image/…`.
 *
 * Optimistic and REVERTED on failure, for the reason the rest of this file is: a cell
 * still showing the new image after a failed save tells the user it stuck.
 */
async function commitImage(file: File) {
	if (!file.type.startsWith("image/")) {
		notify.error(t("ui.error", "Something went wrong"));
		return;
	}

	const url = props.editUrl;
	if (!url) {
		return;
	}

	const key = imageKey.value;
	const previous = props.entity[key];

	saving.value = true;
	try {
		props.entity[key] = await readAsDataUrl(file);

		const res: any = await http(url, {
			method: "POST",
			body: toFormData({
				id: props.entity[props.idKey ?? "id"],
				// An image cell names its own column; an avatar names the key it
				// renders from — the column's search_key is the NAME it sits beside.
				column: isImageCell.value ? props.column.search_key : props.column.image_key,
				value: file,
			}),
			contentType: "multipart/form-data",
		});

		// The STORED path is the server's to decide, so adopt whatever it hands back and
		// drop the local base64 — otherwise the cell sits on a megabyte of data URL and
		// disagrees with the row the moment the table refetches.
		//
		// A whole row wins, exactly as it does for a text edit (§3.5): replacing an avatar
		// can touch more than the one key. `row` ONLY here, though — not `adoptRow()`,
		// which also claims `data`: §3.6 lists `data.url` / `data.value` as SCALAR
		// fallbacks for the stored path, so treating `data` as a row would merge
		// `{ url: … }` in as a stray row key and never write the image key at all.
		if (isPlainObject(res?.row)) {
			Object.assign(props.entity, res.row);
		}
		else {
			const stored = res?.url ?? res?.value ?? res?.data?.url ?? res?.data?.value;
			if (typeof stored === "string" && stored) {
				props.entity[key] = stored;
			}
		}

		notify.success(res?.message ?? t("ui.done", "Done"));
	}
	catch (err: any) {
		props.entity[key] = previous; // nothing was saved
		notify.error(apiMessage(err));
	}
	finally {
		saving.value = false;
	}
}

async function onToggle() {
	const column = props.column;
	if (saving.value) {
		return;
	}

	const key = column.display_key;
	const next = !props.entity[key];
	const previous = props.entity[key];

	props.entity[key] = next; // optimistic

	const template = linkTemplate(column);
	const url = template ? buildRowLink(template, props.entity) : null;

	if (!url) {
		emits("dynamicEmit", { emitName: "toggleChanged", link: "", value: next, column: key } as any);
		return;
	}

	saving.value = true;
	try {
		const res: any = await http(url, { method: "POST", body: { value: next } });
		// Take the row back, exactly as an inline edit does (§3.5). Flipping a switch is
		// rarely a one-field change on the server: the same request that publishes a
		// product stamps `published_at`, and the same one that blocks a user re-derives
		// the row's `_row_color`. Without this the cell moved and the rest of the row —
		// its tint included — went on describing the state it had just left.
		adoptRow(res);
		// Prefer the API's own message — it is the one that knows what actually
		// happened ("User activated", "Product published"), and it is already
		// localised server-side. Fall back only when the endpoint returns nothing.
		notify.success(res?.message ?? t("ui.done", "Done"));
	}
	catch (err: any) {
		props.entity[key] = previous; // put it back — nothing was saved
		// Same for the failure: surface the API's reason (a 422 explaining WHY the
		// toggle was refused) rather than a generic "something went wrong".
		notify.error(apiMessage(err));
	}
	finally {
		saving.value = false;
	}
}

const handleActionClick = (action: ColumnAction) => {
	if (action.emitName) {
		emits("dynamicEmit", action);
		return;
	}
	if (!action.link) {
		return;
	}
	if (action.method && action.method.toUpperCase() !== "GET") {
		void runMethodAction(action);
		return;
	}
	if (isExternalLink(action.link)) {
		window.open(action.link, "_blank", "noopener,noreferrer");
		return;
	}
	navigate(toInternalPath(action.link));
};

// A `method` action (§3.3.4): call it, say what the API said, and have the table
// re-fetch — the row it changed (and any row it added, like a retried build) must
// not keep showing the state from before. One at a time per cell.
async function runMethodAction(action: ColumnAction) {
	if (saving.value) {
		return;
	}
	saving.value = true;
	try {
		const res: any = await http(action.link, { method: action.method!.toUpperCase() as any });
		notify.success(res?.message ?? t("ui.done", "Done"));
		emits("dynamicEmit", { emitName: ROW_ACTION_DONE, link: action.link } as any);
	}
	catch (err: any) {
		notify.error(apiMessage(err));
	}
	finally {
		saving.value = false;
	}
}

// A CellActions control was used. A labelled action that navigates is a real <a>,
// so a new-tab intent (middle/ctrl/⌘-click) is left to the browser exactly as for a
// link cell; everything else is the SPA path.
const onActionRun = (action: ColumnAction, event: MouseEvent) => {
	const anchor = (event.currentTarget as Element | null)?.tagName === "A";
	if (anchor && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
		return;
	}
	event.preventDefault();
	handleActionClick(action);
};

// Links render as a real <a href> (crawlable, and middle-/ctrl-click still opens a
// new tab) but a plain left-click goes to the injected `navigate` service for an
// SPA transition. <NuxtLink> would tie core/ to Nuxt.
const onLinkClick = (event: MouseEvent, url: string | null) => {
	if (!url) {
		return;
	}
	// Let the browser handle new-tab / new-window / download intents.
	if (
		event.defaultPrevented ||
		event.button !== 0 ||
		event.metaKey ||
		event.ctrlKey ||
		event.shiftKey ||
		event.altKey
	) {
		return;
	}
	event.preventDefault();
	navigate(url);
};

const value = () => props.entity[props.column.display_key];

/**
 * The value as DISPLAYABLE text.
 *
 * An object or array never becomes "[object Object]" here. A cell whose value turns
 * out to be a structure means the schema and the row disagree — a `display_key`
 * pointing at a relation, an actions array landing in a text column — and printing
 * the JS coercion of it is worse than useless: it tells the user nothing and it looks
 * like the app is broken. Render nothing instead, and let the empty cell be the signal.
 */
const text = (): string => {
	const v = value();
	if (v === null || v === undefined) {
		return "";
	}
	if (typeof v === "object") {
		return "";
	}
	return String(v);
};

// The cell's text cut to the column's `max_chars` (default 50, see clipText), and
// the full text for its tooltip when it was cut — the record's show page has it whole.
const shownText = (): string => clipText(text(), props.column.max_chars);
const fullTitle = (): string | undefined => (shownText() !== text() ? text() : undefined);

const href = () => {
	const template = linkTemplate(props.column);
	return template ? buildRowLink(template, props.entity) : null;
};
</script>

<template>
  <!-- Numbers sit at the END of their column (right in LTR, left in RTL), where
       digits line up by place value. -->
  <div
    class="flex items-center gap-2"
    :class="column.display_type == 'number' ? 'justify-end' : ''">
    <!-- Inline editor (§3.5). The control is picked from `column.type` — the very
         field the filter modal already builds its control from — so an editable
         `select` gets a dropdown of its own allowed_values and a date gets a date
         picker, with no extra metadata beyond the column's `editable` flag. -->
    <template v-if="editing">
      <!-- v-model, not :value + $event.target.value. Reading the value off the DOM
           node returns a STRING, so a numeric option id came back as "0" and the
           committed value no longer matched any option. v-model hands back the
           option's own value, with its type intact. -->
      <select
        v-if="column.type === 'select'"
        ref="editorEl"
        v-model="draft"
        class="ui-input !py-1 !text-sm"
        @change="commitEdit(draft)"
        @keydown.esc="cancelEdit">
        <option
          v-for="opt in selectOptions"
          :key="String(opt.value)"
          :value="opt.value">
          {{ opt.text ?? opt.value }}
        </option>
      </select>
      <!-- Enter commits, Escape abandons, blur commits — the "click away = save"
           a spreadsheet trains people to expect. -->
      <!-- A date reads dd/mm/yyyy like every other date field (DateInput). It commits
           on Enter and when focus leaves the WHOLE control — not on the hop to its own
           calendar button — and on a day picked from the calendar. -->
      <DateInput
        v-else-if="editorType === 'date'"
        ref="dateEditor"
        v-model="draft"
        :input-class="'ui-input !py-1 !text-sm'"
        @picked="commitDate"
        @enter="commitDate"
        @leave="commitDate"
        @keydown.esc.prevent="cancelEdit" />
      <input
        v-else
        ref="editorEl"
        v-model="draft"
        :type="editorType"
        class="ui-input !py-1 !text-sm"
        @keydown.enter.prevent="commitEdit(draft)"
        @keydown.esc.prevent="cancelEdit"
        @blur="commitEdit(draft)">
    </template>

    <!-- ONE branch renders per cell. This is a single v-if/v-else-if/v-else chain on
         purpose: when the value branch below sat OUTSIDE the chain it rendered in
         ADDITION to the actions branch, so an actions cell printed its buttons and
         then stringified its own ColumnAction[] as "[object Object],[object Object]". -->
    <template v-else>
      <!-- The leading avatar of a text column that declared an `image_key`. The src
           goes through `iconImageSrc()` like every other server-supplied one, and it
           is suppressed on an image CELL, which renders its own thumbnail below from
           the same key rather than printing it twice. -->
      <!-- Editable avatar (`image_editable`): the same round thumbnail, as a button
           that picks and uploads a replacement. Rendered even with no image yet, as a
           placeholder — a row without an avatar is the one most needing one, and an
           empty slot is nothing to click. `.stop` so the pick doesn't also fire the
           row's click or the value's own editor. -->
      <template v-if="canEditAvatar">
        <span class="relative inline-flex shrink-0">
          <button
            type="button"
            class="group/img relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-gray-50 text-gray-400 hover:border-primary/40 dark:border-white/10 dark:bg-white/5"
            :title="t('ui.click_to_edit', 'Click to edit')"
            :disabled="saving"
            @click.stop="pickImage">
            <img
              v-if="imageSrc"
              :src="imageSrc"
              alt=""
              class="h-full w-full object-cover">
            <ImageIcon
              v-else
              class="h-4 w-4" />
            <span
              class="absolute inset-0 flex items-center justify-center bg-black/50 text-white transition"
              :class="saving ? 'opacity-100' : 'opacity-0 group-hover/img:opacity-100'">
              <LoaderCircleIcon
                v-if="saving"
                class="h-3.5 w-3.5 animate-spin" />
              <UploadCloudIcon
                v-else
                class="h-3.5 w-3.5" />
            </span>
          </button>
          <OnlineStatusDot
            v-if="hasStatus"
            :value="statusValue"
            :labels="column.status_labels"
            :show-label="false"
            class="absolute -bottom-0.5 -end-0.5" />
        </span>
        <input
          ref="fileInput"
          type="file"
          accept="image/*"
          class="hidden"
          @change="onImagePicked">
      </template>

      <span
        v-else-if="column.image_key && !isImageCell && imageSrc"
        class="relative inline-flex shrink-0">
        <img
          :src="imageSrc"
          alt=""
          class="h-8 w-8 rounded-full object-cover">
        <OnlineStatusDot
          v-if="hasStatus"
          :value="statusValue"
          :labels="column.status_labels"
          :show-label="false"
          class="absolute -bottom-0.5 -end-0.5" />
      </span>
      <!-- No avatar ⇒ the dot leads the value itself. -->
      <OnlineStatusDot
        v-else-if="hasStatus"
        :value="statusValue"
        :labels="column.status_labels"
        :show-label="false" />

      <!-- Labelled actions render as links, icon-only ones as row buttons with a
           tooltip and an overflow menu — see CellActions. -->
      <CellActions
        v-if="column.has_action"
        :actions="getActions(entity[column.display_key])"
        :max-chars="column.max_chars"
        @run="onActionRun" />

      <!-- toggle — the same boolean, as a switch you can actually flip -->
      <section v-else-if="column.display_type == 'toggle'">
        <button
          type="button"
          role="switch"
          :aria-checked="!!value()"
          :disabled="saving"
          class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50"
          :class="value() ? 'bg-primary' : 'bg-gray-300 dark:bg-gray-600'"
          @click.stop="onToggle">
          <span
            class="inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform"
            :class="value() ? 'translate-x-6 rtl:-translate-x-6' : 'translate-x-1 rtl:-translate-x-1'" />
        </button>
      </section>

      <!-- rating — 3 of 5 ⇒ three gold stars, two gray -->
      <section v-else-if="column.display_type == 'rating'">
        <StarRating
          :value="value()"
          :max="column.max ?? 5" />
      </section>

      <!-- image — a thumbnail cell (§3.6). Editable ⇒ clicking it picks a file and
           uploads it in place; otherwise clicking opens the same full-screen viewer a
           show page uses. It sits OUTSIDE the click-to-edit wrapper below because it
           needs its own affordance (a file picker, not a text box) and its own empty
           state: an editable cell with no image yet must still be clickable, which a
           blank text cell never had to be. -->
      <section v-else-if="isImageCell">
        <component
          :is="canEditImage || canViewImage ? 'button' : 'div'"
          :type="canEditImage || canViewImage ? 'button' : undefined"
          class="group/img relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 text-gray-400 dark:border-white/10 dark:bg-white/5"
          :class="canEditImage ? 'cursor-pointer hover:border-primary/40' : (canViewImage ? 'cursor-zoom-in hover:border-primary/40' : '')"
          :title="canEditImage ? t('ui.click_to_edit', 'Click to edit') : (canViewImage ? t('common.view', 'View') : undefined)"
          @click.stop="canEditImage ? pickImage() : (canViewImage ? (lightboxOpen = true) : null)">
          <img
            v-if="imageSrc"
            :src="imageSrc"
            alt=""
            class="h-full w-full object-cover">
          <ImageIcon
            v-else
            class="h-4 w-4" />

          <!-- The upload affordance. Always visible while saving — the overlay is the
               only thing telling the user the picked file is still in flight. -->
          <span
            v-if="canEditImage"
            class="absolute inset-0 flex items-center justify-center bg-black/50 text-white transition"
            :class="saving ? 'opacity-100' : 'opacity-0 group-hover/img:opacity-100'">
            <LoaderCircleIcon
              v-if="saving"
              class="h-4 w-4 animate-spin" />
            <UploadCloudIcon
              v-else
              class="h-4 w-4" />
          </span>
        </component>

        <input
          v-if="canEditImage"
          ref="fileInput"
          type="file"
          accept="image/*"
          class="hidden"
          @change="onImagePicked">

        <!-- Gated on having a src, never on `lightboxOpen`: the viewer arms its
             Escape/zoom key handler in a watcher on `open`, and a watcher does not
             fire for a component created already-open. -->
        <ImageLightbox
          v-if="imageSrc"
          :open="lightboxOpen"
          :src="imageSrc"
          :name="column.display_name"
          @close="lightboxOpen = false" />
      </section>

      <!-- Every plain value. An editable column wraps it in a click-to-edit affordance. -->
      <component
        :is="canEdit ? 'button' : 'div'"
        v-else
        :type="canEdit ? 'button' : undefined"
        class="flex min-w-0 items-center gap-2 text-start"
        :class="canEdit
          ? '-mx-1 cursor-text rounded px-1 transition hover:bg-primary/10 hover:ring-1 hover:ring-primary/30'
          : ''"
        :title="canEdit ? t('ui.click_to_edit', 'Click to edit') : undefined"
        @click="canEdit && startEdit()">
        <section v-if="column.display_type == 'date'">
          <time
            v-if="dateIso()"
            :datetime="dateIso()"
            :title="dateTitle()"
            class="whitespace-nowrap">{{ dateText() }}</time>
          <p v-else>
            {{ formatDate(value()) }}
          </p>
        </section>

        <section
          v-else-if="column.display_type == 'number'"
          class="tabular-nums"
          :class="isZero() ? 'text-gray-400 dark:text-gray-500' : ''">
          <p>{{ numberText() }}</p>
        </section>

        <section
          v-else-if="column.display_type == 'color'"
          class="flex items-center gap-2">
          <div
            class="h-4 w-4 rounded-full"
            :style="{ backgroundColor: value() }" />
          <p>{{ text() }}</p>
        </section>

        <section v-else-if="column.display_type == 'badge'">
          <span
            class="ui-badge px-2.5 py-0.5 text-xs"
            :style="badgeStyle(column, value())">
            {{ text() }}
          </span>
        </section>

        <section v-else-if="column.display_type == 'boolean'">
          <BaseBadge
            :variant="value() ? 'success' : 'danger'"
            :title="value() ? t('ui.yes') : t('ui.no')" />
        </section>

        <section
          v-else-if="linkTemplate(column) && column.display_type == 'link'"
          class="font-bold text-primary">
          <a
            v-if="href()"
            :href="href()"
            :title="fullTitle()"
            @click="onLinkClick($event, href())">
            {{ shownText() }}
          </a>
          <p
            v-else
            class="text-light"
            :title="fullTitle()">
            {{ shownText() }}
          </p>
        </section>

        <!-- `string` and every unmapped display_type fall through to text. -->
        <section v-else>
          <p :title="fullTitle()">
            <template
              v-for="(part, i) in brParts(shownText())"
              :key="i">
              <br v-if="i">{{ part }}
            </template>
          </p>
        </section>
      </component>
    </template>
  </div>
</template>
