<script setup lang="ts">
import { computed, ref } from "vue";
import BaseBadge from "./BaseBadge.vue";
import LucideIcon from "./LucideIcon.vue";
import StarRating from "./StarRating.vue";
import type { ColumnAction, TableColumn } from "../../types/SearchableTable";
import type { SelectInputOption } from "../../types/IDynamicForm";
import { useDynamicUi } from "../../context";
import { actionClasses } from "../../utils/actionClasses";
import {
	badgeStyle,
	brParts,
	buildRowLink,
	getActions,
	isExternalLink,
	linkTemplate,
	toInternalPath,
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

const { tr: t, navigate, formatDate, http, notify } = useDynamicUi();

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

const canEdit = computed(() => !!props.editUrl && !!props.column.editable && !props.column.has_action);

const selectOptions = computed<SelectInputOption[]>(() => {
	const allowed = props.column.allowed_values;
	return allowed && allowed.type === "static" ? allowed.options ?? [] : [];
});

/** The native <input type> for a non-select editable column. */
const inputType = computed(() => {
	switch (props.column.type) {
		case "number": return "number";
		case "date": return "date";
		default: return "text";
	}
});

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
	const current = currentValue();
	// Snap the draft to the OPTION'S OWN value object, not merely something that
	// stringifies the same. `<select>` matches its options by identity, so a row
	// carrying "0" (string) against an option whose value is 0 (number) selects
	// nothing at all — the dropdown opens blank on a cell that plainly has a value.
	draft.value = isSelect.value ? (optionByValue(current)?.value ?? current) : current;
	editing.value = true;
}

function cancelEdit() {
	editing.value = false;
	draft.value = null;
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

	// Compare VALUES, not the rendered text — otherwise picking the option whose text
	// happens to equal the old text would look like a change, and vice versa.
	if (String(next ?? "") === String(currentValue() ?? "")) {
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
	if (isExternalLink(action.link)) {
		window.open(action.link, "_blank", "noopener,noreferrer");
		return;
	}
	navigate(toInternalPath(action.link));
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

const href = () => {
	const template = linkTemplate(props.column);
	return template ? buildRowLink(template, props.entity) : null;
};
</script>

<template>
  <div class="flex items-center gap-2">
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
      <input
        v-else
        v-model="draft"
        :type="inputType"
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
      <img
        v-if="column.image_key"
        :src="entity[column.image_key]"
        alt=""
        class="h-8 w-8 shrink-0 rounded-full object-cover">

      <section
        v-if="column.has_action"
        class="flex items-center gap-2">
        <span
          v-for="(action, index) in getActions(entity[column.display_key])"
          :key="index"
          class="flex cursor-pointer items-center gap-2 font-bold"
          :class="actionClasses(action)"
          @click="() => handleActionClick(action)">
          <span v-if="action.label">{{ action.label }}</span>
          <LucideIcon
            v-if="action.iconName"
            :name="action.iconName"
            :icon-classes="actionClasses(action).join(' ')" />
        </span>
      </section>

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
          <p>{{ formatDate(value()) }}</p>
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
            @click="onLinkClick($event, href())">
            {{ text() }}
          </a>
          <p
            v-else
            class="text-light">
            {{ text() }}
          </p>
        </section>

        <!-- `string` and every unmapped display_type fall through to text. -->
        <section v-else>
          <p>
            <template
              v-for="(part, i) in brParts(text())"
              :key="i">
              <br v-if="i">{{ part }}
            </template>
          </p>
        </section>
      </component>
    </template>
  </div>
</template>
