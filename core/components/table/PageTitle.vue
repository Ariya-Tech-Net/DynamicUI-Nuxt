<script setup lang="ts">
import { computed, ref, watchEffect } from "vue";
import { useDynamicUi } from "../../context";
import { useTableExport } from "../../composables/useTableExport";
import { FunnelPlusIcon, BadgePlusIcon, DownloadIcon, XIcon } from "lucide-vue-next";
import BaseButton from "../form/BaseButton.vue";
import LucideIcon from "../base/LucideIcon.vue";
import type { ColumnFilter, TableFilter } from "../../composables/useTableData";
import type { ITableColumns } from "../../types/SearchableTable";

const emit = defineEmits(['addButtonClicked', 'filterButtonClicked', 'export']);

const props = withDefaults(defineProps<{
		createButtonTitle?: string
		pageTitle: string
		pageDescription: string
		// Lucide icon name for this section (match the sidebar item's icon).
		icon?: string
		isFilterable?: boolean
		exportUrl?: string
		exportFilters?: TableFilter
		// Active column filters (usually store.tableData.filters.tableFilters) — when
		// set, they're shown as removable chips and the filter button turns "active".
		filters?: ColumnFilter[]
		// Column metadata (store.tableColumns) so chips can show display names/labels.
		tableColumns?: ITableColumns
	}>()
	, {
		isFilterable: true
	})

// Framework-agnostic translate (host-provided, falls back to the given string).
const { tr, navigate } = useDynamicUi();

// Keep the document title in sync with the page title. `useHead` is Nuxt-only,
// so we set it directly here to keep core/ framework-independent.
watchEffect(() => {
	if (typeof document !== 'undefined')
	{
		document.title = props.pageTitle ?? 'TITLE';
	}
})

const { downloadExport } = useTableExport();
const isExporting = ref(false);

// The export URL: an explicit prop wins, else fall back to the one the SCHEMA
// already carries (`table_data.exportUrl`, which TableColumns exposes).
//
// The fallback is the point. The button renders only when it has a URL, and every
// page was expected to hand-wire `:export-url="columns.exportUrl"` — so a backend
// that had enabled export got no button at all until someone remembered to thread
// it through. If the schema says the resource is exportable, the button shows.
const resolvedExportUrl = computed(() => props.exportUrl ?? props.tableColumns?.exportUrl ?? undefined);

// The create button, same principle as the export one: the SCHEMA already knows
// whether this resource can be created and where its form lives, so the button shows
// from `table_data` alone instead of every page hand-wiring it.
//
// An explicit prop still wins, so existing pages are untouched.
const resolvedCreateTitle = computed(
	() => props.createButtonTitle ?? props.tableColumns?.createButtonTitle ?? undefined,
);

const resolvedCreateUrl = computed(() => props.tableColumns?.createUrl ?? undefined);

// A URL is enough on its own. The button used to require a TITLE, so a schema that
// declared only `createUrl` — which a tree's does, and which is the half that actually
// says "this resource can be created" — rendered no button at all: the feature looked
// broken while being correctly configured. A label-less button falls back to the
// generic "Create", which is right far more often than showing nothing.
const showCreate = computed(() => Boolean(resolvedCreateTitle.value || resolvedCreateUrl.value));
const createLabel = computed(() => resolvedCreateTitle.value ?? tr('ui.create', 'Create'));

// `createUrl` present ⇒ navigate. Absent ⇒ just emit, so a host that opens a modal on
// `addButtonClicked` keeps working exactly as before.
//
// A URL still carrying a `:token` is a TEMPLATE, not a destination — the tree's
// per-node "add child" link is one (`/categories/create?parent=:id`), and it is only
// resolvable against a row. Navigating to it verbatim would land on a literal `:id`,
// so the header button emits and leaves it to the host instead.
const onCreate = () => {
	emit('addButtonClicked');
	const url = resolvedCreateUrl.value;
	if (url && !/:[A-Za-z_][A-Za-z0-9_]*/.test(url)) {
		navigate(url);
	}
};

// --- Active filters --------------------------------------------------------
const activeFilters = computed<ColumnFilter[]>(() => props.filters ?? []);
const hasFilters = computed(() => activeFilters.value.length > 0);

// Resolve a filter's column key → its human display name (falls back to the key).
const columnLabel = (key: string): string => {
	const cols = props.tableColumns?.columns as Record<string, any> | undefined;
	if (!cols) return key;
	const col = Object.values(cols).find((c: any) => c?.search_key === key) as any;
	return col?.display_name ?? key;
};

// `method` can be null on a row the user never completed. Guard it, or the
// key becomes `filters.methods.null` with a null fallback and `tr` returns
// that key verbatim. TableFilterModal no longer emits such rows, but a chip
// showing an i18n key is a bad enough failure mode to defend against twice.
const methodLabel = (method: string): string =>
	method ? tr(`filters.methods.${method}`, method) : '';

// Remove one filter / clear all — mutate the array in place (it's the store's
// reactive tableFilters by reference), which the store's deep watch picks up and
// re-queries. No extra page wiring needed.
const removeFilter = (index: number) => activeFilters.value.splice(index, 1);
const clearFilters = () => activeFilters.value.splice(0);

const defaultFilters: TableFilter = {
	per_page: 20,
	current_page: 1,
	sort_column: 'created_at',
	sort_direction: 'desc',
	tableFilters: [],
};

// Name the download after the page + today's date, e.g. "Doctors-2026-06-24.xlsx".
// Keeps unicode (so Arabic titles work); strips only filename-illegal characters.
const exportFileName = () => {
	const name = (props.pageTitle || 'export')
		.toString()
		.trim()
		.replace(/\s+/g, '-')
		.replace(/[\\/:*?"<>|]+/g, '');
	const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
	return `${name || 'export'}-${date}.xlsx`;
};

const handleExport = async () => {
	emit('export');
	if (!resolvedExportUrl.value)
	{
		return;
	}
	try
	{
		isExporting.value = true;
		await downloadExport(resolvedExportUrl.value, props.exportFilters ?? defaultFilters, exportFileName());
	}
	catch (err)
	{
		console.error('export error=>', err);
	}
	finally
	{
		isExporting.value = false;
	}
};

</script>

<template>
  <div class="mb-8">
    <div class="lg:flex justify-between items-center">
      <div class="flex items-center gap-3">
        <!-- Section icon — the same Lucide icon this section uses in the sidebar. -->
        <div
          v-if="icon"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <LucideIcon
            :name="icon"
            class="h-6 w-6" />
        </div>
        <div>
          <h1 class="ui-page-title">
            {{ pageTitle }}
          </h1>
          <p class="mt-2 text-gray-600 dark:text-gray-200">
            {{ pageDescription }}
          </p>
        </div>
      </div>
      <div class="mt-4 flex flex-wrap items-center gap-2 lg:mt-0">
        <!-- Host buttons, BEFORE the built-ins. `#actions` and the default slot are
             kept as-is for existing pages; `#actions-end` is the one to reach for
             when a button should sit after create/filter/export. -->
        <slot name="actions" />
        <slot />

        <BaseButton
          v-if="showCreate"
          class="flex"
          variant="primary"
          @click="onCreate">
          <BadgePlusIcon class="w-5 h-5 mr-2" />
          {{ createLabel }}
        </BaseButton>
        <BaseButton
          v-if="isFilterable"
          class="relative flex"
          variant="secondary"
          :class="hasFilters ? '!bg-gray-200 !text-gray-800 ring-2 ring-primary/30 dark:!bg-white/15 dark:!text-white' : ''"
          @click="$emit('filterButtonClicked')">
          <FunnelPlusIcon class="w-5 h-5 " />
          <span
            v-if="hasFilters"
            class="absolute -end-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
            {{ activeFilters.length }}
          </span>
        </BaseButton>
        <BaseButton
          v-if="resolvedExportUrl"
          class="flex"
          variant="secondary"
          :is-loading="isExporting"
          :disabled="isExporting"
          @click="handleExport">
          <DownloadIcon class="w-5 h-5 " />
        </BaseButton>

        <!-- Host buttons, AFTER the built-ins. -->
        <slot name="actions-end" />
      </div>
    </div>

    <!-- Active filter chips -->
    <div
      v-if="hasFilters"
      class="mt-4 flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ tr('filters.active', 'Active filters:') }}</span>
      <span
        v-for="(f, i) in activeFilters"
        :key="i"
        class="inline-flex items-center gap-1.5 rounded-full bg-primary/10 py-1 ps-3 pe-1.5 text-xs font-medium text-primary">
        <!-- inline-flex + gap, NOT whitespace between the spans: Vue's default
             `whitespace: "condense"` deletes a whitespace-only text node that
             contains a newline, so source formatting can't be relied on to
             separate them — the chip rendered as "الرمزيساويش". -->
        <span class="inline-flex items-center gap-1">
          <span class="font-semibold">{{ columnLabel(f.column) }}</span>
          <span class="opacity-70">{{ methodLabel(f.method) }}</span>
          <span class="font-semibold">{{ f.valueLabel ?? f.value }}</span>
        </span>
        <button
          type="button"
          class="flex h-4 w-4 items-center justify-center rounded-full text-primary transition hover:bg-primary hover:text-white"
          :aria-label="tr('filters.remove', 'Remove filter')"
          @click="removeFilter(i)">
          <XIcon class="h-3 w-3" />
        </button>
      </span>
      <button
        type="button"
        class="text-xs font-semibold text-red-600 hover:underline"
        @click="clearFilters">
        {{ tr('filters.clear', 'Clear all') }}
      </button>
    </div>
  </div>
</template>
