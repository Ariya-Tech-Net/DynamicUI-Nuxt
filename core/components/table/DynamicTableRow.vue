<script setup lang="ts">
import BaseBadge from "../base/BaseBadge.vue";
import type {ColumnAction, TableColumn} from "../../types/SearchableTable";
import LucideIcon from '../base/LucideIcon.vue'
import { useDynamicUi } from '../../context'


const { tr: t, navigate, formatDate } = useDynamicUi();

const props = defineProps<{
	entity: Record<string, any>,
	tableColumns?: TableColumn[];
}>();
const emits = defineEmits(["dynamicEmit"])

const isExternalLink = (url: string): boolean => {
	if (!url)
	{
		return false;
	}

	// Check for special protocols
	if (/^(mailto:|tel:|ftp:)/.test(url))
	{
		return true;
	}

	// Check if it's an HTTP(S) URL
	if (/^https?:/.test(url))
	{
		try
		{
			const urlObj = new URL(url);
			const currentOrigin = window.location.origin;

			// If the URL's origin is different from current app, it's external
			return urlObj.origin !== currentOrigin;
		}
		catch
		{
			return false;
		}
	}

	// Relative paths are internal
	return false;
};

const handelActionClick = (action: ColumnAction) => {
	if (action.emitName)
	{
		emits("dynamicEmit", action);
	}
	else if (action.link)
	{
		if (isExternalLink(action.link))
		{
			window.open(action.link, '_blank', 'noopener,noreferrer');
		}
		else
		{
			// Remove the domain if it's the same as the app domain
			let internalLink = action.link;
			try
			{
				const urlObj = new URL(action.link);
				if (urlObj.origin === window.location.origin)
				{
					internalLink = urlObj.pathname + urlObj.search + urlObj.hash;
				}
			}
			catch
			{
				// Already a relative path
			}
			navigate(internalLink);
		}
	}


};

// A column's action cell can arrive in three shapes from the API:
//   • an array of actions       → use as-is
//   • a single action object     → wrap in an array
//   • an object/map keyed by id  → take its values (e.g. a Laravel associative
//                                   array, which serialises to {} not [])
// Normalise all of them to ColumnAction[] so the template iterates uniformly.
const ACTION_KEYS = ["link", "emitName", "iconName", "label", "tailwindClasses"] as const;

const isColumnAction = (v: any): v is ColumnAction =>
	!!v && typeof v === "object" && ACTION_KEYS.some((k) => k in v);

const getActions = (
	value: ColumnAction | ColumnAction[] | Record<string, ColumnAction> | null | undefined,
): ColumnAction[] => {
	if (value == null)
	{
		return [];
	}
	if (Array.isArray(value))
	{
		return value;
	}
	if (isColumnAction(value))
	{
		return [value];
	}
	return Object.values(value);
};

// A text cell may contain literal <br> tags from the API — render them as real
// line breaks instead of showing the raw tag. Splitting on <br>/<br/>/<br /> and
// emitting a <br> element between each escaped text part keeps it XSS-safe (no
// v-html), so only line breaks are applied, not arbitrary markup.
const brParts = (value: any): string[] => String(value ?? "").split(/<br\s*\/?>/gi);

// Badge cell colours: prefer the per-value pair, else the column default (see
// doc/NUXT_INTEGRATION.md §3.1.1). Returns an inline-style object.
const badgeStyle = (column: TableColumn, value: any) => {
	const pair = column.badge_colors?.[String(value)] ?? column.badge;
	return pair ? { backgroundColor: pair.background_color, color: pair.text_color } : {};
};

// Build a cell link from a `linkAddress` template by replacing every `:field`
// token with that row's value (URL-encoded) — `:id` → row id, `:patient_id` →
// row.patient_id, … so a cell can link to a RELATED entity. Returns null when
// any referenced field is missing/empty, so the cell renders as plain text
// instead of a broken link (NUXT_INTEGRATION.md §3.1).
const buildRowLink = (
	template: string,
	row: Record<string, any>,
): string | null => {
	let ok = true;
	const url = template.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_match, key: string) => {
		const val = row[key];
		if (val === null || val === undefined || val === "") {
			ok = false;
			return "";
		}
		return encodeURIComponent(String(val));
	});
	return ok ? url : null;
};

// Row links render as a real <a href> (so they are crawlable, and middle-/ctrl-
// click still opens a new tab) but a plain left-click is handed to the injected
// `navigate` service for an SPA transition. Using <NuxtLink> here would tie the
// core to Nuxt; `navigate` is whatever the host wired up (navigateTo, router.push,
// or the default window.location.assign).
const onRowLinkClick = (event: MouseEvent, url: string | null) => {
	if (!url) return;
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

</script>

<template>
  <tr
    :key="entity.id"
    class="ui-table-row">
    <td
      v-for="column in tableColumns"
      :key="column.search_key"
      class="table-cell  ">
      <div class="flex items-center gap-2">
        <img
          v-if="column.image_key"
          :src="entity[column.image_key]"
          alt="image_key"
          class="w-8 h-8 rounded-full object-cover">
        <!--	      // start action-->
        <section
          v-if="column.has_action"
          class="flex items-center gap-2">
          <span
            v-for="(action, index) in getActions(entity[column.display_key])"
            :key="index"
            class="flex items-center gap-2 font-bold cursor-pointer"
            :class="action.tailwindClasses"
            @click="() => handelActionClick(action)">
            <span v-if="action.label">{{ action.label }}</span>
            <LucideIcon
              v-if="action.iconName"
              :name="action.iconName"
              :icon-classes="action.tailwindClasses" />
          </span>
        </section>
        <!--				// end action-->
        <section v-else-if="column.display_type == 'string'">
          <p>
            <template
              v-for="(part, i) in brParts(entity[column.display_key])"
              :key="i">
              <br v-if="i">{{ part }}
            </template>
          </p>
        </section>
        <section v-else-if="column.display_type == 'date'">
          <p>
            {{ formatDate(entity[column.display_key]) }}
          </p>
        </section>

        <section
          v-else-if="column.display_type == 'color'"
          class="flex items-center gap-2">
          <div
            class="w-4 h-4 rounded-full "
            :style="{ backgroundColor: entity[column.display_key] }" />
          <p>{{ entity[column.display_key] }}</p>
        </section>

        <section v-else-if="column.display_type == 'badge'">
          <span
            class="ui-badge px-2.5 py-0.5 text-xs"
            :style="badgeStyle(column, entity[column.display_key])">
            {{ entity[column.display_key] }}
          </span>
        </section>


        <section v-else-if="column.display_type == 'boolean'">
          <BaseBadge
            :variant="entity[column.display_key] ? 'success' : 'danger'"
            :title="entity[column.display_key]? t('ui.yes') : t('ui.no')" />
        </section>


        <section
          v-else-if="(column.linkAddress ?? column.link_address) && column.display_type == 'link'"
          class="text-primary font-bold">
          <a
            v-if="buildRowLink(column.linkAddress ?? column.link_address, entity)"
            :href="buildRowLink(column.linkAddress ?? column.link_address, entity)"
            @click="onRowLinkClick($event, buildRowLink(column.linkAddress ?? column.link_address, entity))">
            {{ entity[column.display_key] }}
          </a>
          <p
            v-else
            class="text-light">
            {{ entity[column.display_key] }}
          </p>
        </section>

        <section v-else>
          <p>
            <template
              v-for="(part, i) in brParts(entity[column.display_key])"
              :key="i">
              <br v-if="i">{{ part }}
            </template>
          </p>
        </section>
      </div>
    </td>
  </tr>
</template>

<style scoped>

</style>