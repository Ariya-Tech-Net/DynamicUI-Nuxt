<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, watchEffect } from "vue";
import { useDynamicUi } from "../../context";
import { useTableExport } from "../../composables/useTableExport";
import { FunnelPlusIcon, BadgePlusIcon, DownloadIcon, SearchIcon, XIcon } from "lucide-vue-next";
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
		// The table's reactive filters (store.tableData.filters). With it, and a schema
		// that opted into `quickSearch` (§3.9), the header shows a search box that
		// writes `filters.search` — the store's existing filters watcher refetches.
		searchFilters?: TableFilter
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

// --- Quick search (§3.9) ----------------------------------------------------
//
// Debounced, so a typed word is one request rather than one per keystroke, and the
// page goes back to 1 — page 4 of the old result set is usually past the end of the
// new one. The box keeps its own text and only writes the filters on settle, so a
// slow response never overwrites what the user is still typing.
const showSearch = computed(() => Boolean(props.tableColumns?.quickSearch && props.searchFilters));
const searchText = ref(props.searchFilters?.search ?? '');
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const commitSearch = (value: string) => {
	const filters = props.searchFilters;
	if (!filters || (filters.search ?? '') === value) return;
	filters.search = value;
	filters.current_page = 1;
};
watch(searchText, (value) => {
	clearTimeout(searchTimer);
	searchTimer = setTimeout(() => commitSearch(value.trim()), 350);
});
// A filters object that arrives (or is reset) after mount carries its own term.
watch(() => props.searchFilters?.search, (value) => {
	if ((value ?? '') !== searchText.value.trim()) searchText.value = value ?? '';
});
const clearSearch = () => {
	clearTimeout(searchTimer);
	searchText.value = '';
	commitSearch('');
};
onBeforeUnmount(() => clearTimeout(searchTimer));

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
        <!-- Quick search (§3.9). `type="search"` for the mobile keyboard's search key;
             the native clear "×" is hidden in favour of our own, which also clears
             the request immediately instead of after the debounce. -->
        <label
          v-if="showSearch"
          class="relative block w-full sm:w-64">
          <span class="sr-only">{{ tr('ui.search', 'Search') }}</span>
          <SearchIcon class="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            v-model="searchText"
            type="search"
            enterkeyhint="search"
            :placeholder="tr('ui.search', 'Search') + '…'"
            class="ui-input dui-search !py-2 !text-sm ps-9 pe-9"
            @keydown.esc="clearSearch">
          <button
            v-if="searchText"
            type="button"
            class="absolute end-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-900/[0.06] hover:text-gray-700 dark:hover:bg-white/10 dark:hover:text-gray-200"
            :aria-label="tr('ui.clear', 'Clear')"
            @click="clearSearch">
            <XIcon class="h-3.5 w-3.5" />
          </button>
        </label>

        <!-- Host buttons, BEFORE the built-ins. `#actions` and the default slot are
             kept as-is for existing pages; `#actions-end` is the one to reach for
             when a button should sit after create/filter/export. -->
        <slot name="actions" />
        <slot />

        <!-- No `class="flex"` / `mr-2` here any more: `.ui-btn` is already an
             inline-flex row with a logical `gap`, and the physical `mr-2` put the
             icon on the wrong side of the label under RTL. -->
        <BaseButton
          v-if="showCreate"
          variant="primary"
          @click="onCreate">
          <BadgePlusIcon class="order-first h-4 w-4" />
          {{ createLabel }}
        </BaseButton>
        <!-- Active filters tint the button with the brand rather than forcing a
             gray slab over the theme: the old `!bg-gray-200` beat every theme's
             secondary button and read as "disabled" next to its neighbours. -->
        <BaseButton
          v-if="isFilterable"
          class="relative ui-tip ui-tip--below"
          variant="secondary"
          :class="hasFilters ? '!text-primary ring-2 ring-primary/40 dark:!text-primary-light' : ''"
          :aria-label="tr('ui.filter', 'Filter')"
          :data-tip="tr('ui.filter', 'Filter')"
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
          variant="secondary"
          class="ui-tip ui-tip--below"
          :aria-label="tr('ui.export', 'Export')"
          :data-tip="tr('ui.export', 'Export')"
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
