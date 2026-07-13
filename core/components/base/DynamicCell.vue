<script setup lang="ts">
import { ref } from "vue";
import BaseBadge from "./BaseBadge.vue";
import LucideIcon from "./LucideIcon.vue";
import StarRating from "./StarRating.vue";
import type { ColumnAction, TableColumn } from "../../types/SearchableTable";
import { useDynamicUi } from "../../context";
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
		notify.error(
			err?.data?.message ?? err?.response?._data?.message ?? err?.message ?? t("ui.error", "Something went wrong"),
		);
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
const href = () => {
	const template = linkTemplate(props.column);
	return template ? buildRowLink(template, props.entity) : null;
};
</script>

<template>
  <div class="flex items-center gap-2">
    <img
      v-if="column.image_key"
      :src="entity[column.image_key]"
      alt=""
      class="h-8 w-8 rounded-full object-cover">

    <section
      v-if="column.has_action"
      class="flex items-center gap-2">
      <span
        v-for="(action, index) in getActions(entity[column.display_key])"
        :key="index"
        class="flex cursor-pointer items-center gap-2 font-bold"
        :class="action.tailwindClasses"
        @click="() => handleActionClick(action)">
        <span v-if="action.label">{{ action.label }}</span>
        <LucideIcon
          v-if="action.iconName"
          :name="action.iconName"
          :icon-classes="action.tailwindClasses" />
      </span>
    </section>

    <section v-else-if="column.display_type == 'date'">
      <p>{{ formatDate(value()) }}</p>
    </section>

    <section
      v-else-if="column.display_type == 'color'"
      class="flex items-center gap-2">
      <div
        class="h-4 w-4 rounded-full"
        :style="{ backgroundColor: value() }" />
      <p>{{ value() }}</p>
    </section>

    <section v-else-if="column.display_type == 'badge'">
      <span
        class="ui-badge px-2.5 py-0.5 text-xs"
        :style="badgeStyle(column, value())">
        {{ value() }}
      </span>
    </section>

    <section v-else-if="column.display_type == 'boolean'">
      <BaseBadge
        :variant="value() ? 'success' : 'danger'"
        :title="value() ? t('ui.yes') : t('ui.no')" />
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

    <!-- rating — 3 of 5 ⇒ three gold stars, two gray. Stars only: the "3/5" is
         redundant next to them and just makes the column wider. -->
    <section v-else-if="column.display_type == 'rating'">
      <StarRating
        :value="value()"
        :max="column.max ?? 5" />
    </section>

    <section
      v-else-if="linkTemplate(column) && column.display_type == 'link'"
      class="font-bold text-primary">
      <a
        v-if="href()"
        :href="href()"
        @click="onLinkClick($event, href())">
        {{ value() }}
      </a>
      <p
        v-else
        class="text-light">
        {{ value() }}
      </p>
    </section>

    <!-- `string` and every unmapped display_type fall through to text. -->
    <section v-else>
      <p>
        <template
          v-for="(part, i) in brParts(value())"
          :key="i">
          <br v-if="i">{{ part }}
        </template>
      </p>
    </section>
  </div>
</template>
