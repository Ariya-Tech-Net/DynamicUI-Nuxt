<script setup lang="ts">
/**
 * Renders whatever the server said this URL is (NUXT_INTEGRATION.md §10).
 *
 * One component, every page type. That is the whole point of a dynamic page: the
 * host stops owning a file per resource, and a new screen becomes a backend-only
 * change. Each branch below hands the descriptor's `schema` straight to the
 * component that already renders that shape — there is no second rendering path,
 * so a resource behaves identically whether the host routed to it explicitly or
 * the server resolved it here.
 *
 * What this component DOES own is the wiring a host page used to write by hand:
 * seeding a form from an in-hand schema, fetching a table's rows and re-fetching
 * them on sort/filter/page, and publishing a refresh a show action can reach.
 */
import { computed, provide, ref, watch } from "vue";
import type {
	DynamicPageDescriptor,
	DynamicTablePage,
	DynamicTreePage,
} from "../../types/DynamicPage";
import type { ColumnAction, ITableColumns } from "../../types/SearchableTable";
import type { DynamicShow, ShowAction } from "../../types/DynamicShow";
import { TableColumns } from "../../types/SearchableTable";
import { useTableData, type TableData } from "../../composables/useTableData";
import { useDynamicForm } from "../../composables/useDynamicForm";
import { SHOW_REFRESH } from "../../composables/useDynamicShow";
import { extractRows } from "../../utils/pageRows";
import { backgroundStyle } from "../../utils/background";
import { useDynamicUi } from "../../context";

import DynamicFormComponent from "../form/DynamicFormComponent.vue";
import DynamicTabbedFormComponent from "../form/DynamicTabbedFormComponent.vue";
import DynamicShowComponent from "../show/DynamicShowComponent.vue";
import DynamicTreeComponent from "../tree/DynamicTreeComponent.vue";
import BaseTable from "../table/BaseTable.vue";
import DynamicCardGrid from "../cards/DynamicCardGrid.vue";
import PageTitle from "../table/PageTitle.vue";
import LucideIcon from "../base/LucideIcon.vue";
import BaseErrorMessage from "../base/BaseErrorMessage.vue";
import DynamicHtmlPage from "./DynamicHtmlPage.vue";
import DynamicDashboardComponent from "../dashboard/DynamicDashboardComponent.vue";

const props = withDefaults(
	defineProps<{
		page: DynamicPageDescriptor | null | undefined;
		loading?: boolean;
		/**
		 * Re-resolve this page from the server. Wired to SHOW_REFRESH below, so an
		 * action a show page performs itself refreshes the WHOLE descriptor — the
		 * action may have changed the title or the available buttons, not just a
		 * field, and re-rendering only part of it would leave the page lying.
		 */
		reload?: () => unknown | Promise<unknown>;
		/** Open a `table` page in its cards view, when the schema allows one. */
		asCards?: boolean;
	}>(),
	{ loading: false, asCards: false },
);

const emit = defineEmits<{
	// A row/show action carrying an `emitName` — the host's to interpret, exactly
	// as it is when the host renders a BaseTable itself.
	(e: "dynamicEmit", action: ColumnAction | ShowAction): void;
	// A form page submitted successfully.
	(e: "success", response: any): void;
}>();

const { http } = useDynamicUi();

const pageBackground = computed(() => backgroundStyle(props.page?.background));

// ---------------------------------------------------------------------------
// form / tabbed_form
// ---------------------------------------------------------------------------

// One instance for the lifetime of the component; `setFormConfig` re-seeds it when
// the descriptor changes. The schema is ALREADY in hand — going through
// `fetchFormConfig` would be a second round-trip for data we were just handed.
const form = useDynamicForm();

// ---------------------------------------------------------------------------
// table / cards / tree — the row pipeline
// ---------------------------------------------------------------------------

// The resolved rows schema — inline from the descriptor, or fetched from its
// `schemaUrl`. Held separately because the template can no longer read
// `page.schema` directly: for a `schemaUrl` page there isn't one.
const rowSchema = ref<any>(null);
const tableColumns = ref<ITableColumns>();
const tableData = ref<TableData>();
const rows = ref<Record<string, any>[]>([]);
const rowsLoading = ref(false);
const rowsError = ref<string | undefined>();
const isFilterModalOpen = ref(false);
const showCards = ref(false);

/** A `table` page whose schema also offers cards (§3.4) gets a view toggle. */
const canToggleCards = computed(
	() => props.page?.type === "table" && Boolean(tableColumns.value?.enableCards),
);

/**
 * The schema for a rows page: inline when the descriptor carried it, else fetched
 * from `schemaUrl` (§10.2).
 *
 * The fetch exists because a resource already HAS a schema endpoint — `index-data`
 * for a table, `tree-data` for a tree — and a resolver should be free to hand over
 * the URL it already has instead of building a table it may not need. The response
 * is the ordinary one those endpoints send, so the key is `table_data`/`tree_data`.
 */
async function resolveSchema(page: DynamicTablePage | DynamicTreePage): Promise<any> {
	if (page.schema) return page.schema;
	if (!page.schemaUrl) return null;

	const response: any = await http(page.schemaUrl);
	return response?.table_data ?? response?.tree_data ?? response?.data ?? response;
}

/**
 * @param options.quiet reload in the background: the rows on screen stay until the new
 *   ones arrive, with no loading state. Used after a tree move/delete — the tree already
 *   shows the result, and swapping it for "Loading…" on every drag made it flash.
 */
async function fetchRows(options?: { quiet?: boolean } | null): Promise<void> {
	const page = props.page;
	if (!page) return;
	if (page.type !== "table" && page.type !== "cards" && page.type !== "tree") return;

	const source = page as DynamicTablePage | DynamicTreePage;
	if (!source.dataUrl) return;

	// Quiet only when there is something on screen to keep showing.
	const quiet = !!options?.quiet && rows.value.length > 0;
	if (!quiet) rowsLoading.value = true;
	rowsError.value = undefined;

	try {
		// A tree is served UNPAGINATED (§8.2) — it nests the whole flat list client
		// side, so sending paging params would silently truncate the hierarchy.
		let query: Record<string, any> = {};

		if (page.type !== "tree" && tableData.value) {
			const filters = tableData.value.filters;
			query = {
				// §4: `filters` may be sent JSON-encoded; the API decodes it.
				filters: JSON.stringify(filters.tableFilters),
				sort_column: filters.sort_column,
				sort_direction: filters.sort_direction,
				per_page: filters.per_page,
				current_page: filters.current_page,
				// §3.9 — sent only when there is a term, so a table without the box
				// sends exactly the request it always has.
				...(filters.search?.trim() ? { search: filters.search.trim() } : {}),
			};
		}

		const response = await http(source.dataUrl, { query });
		const extracted = extractRows(response, source.dataKey);

		rows.value = extracted.rows;

		if (tableData.value) {
			tableData.value.totalItems = extracted.total;
			tableData.value.totalPages = extracted.lastPage;
		}
	} catch (error) {
		rowsError.value = "Failed to load data.";
		console.error("Error fetching dynamic page rows:", error);
	} finally {
		rowsLoading.value = false;
	}
}

// ---------------------------------------------------------------------------
// Descriptor → state
// ---------------------------------------------------------------------------

// Bumped on every descriptor change. `resolveSchema` may await a fetch, and by the
// time it lands the user can already be on a different page — without this the
// slower of two overlapping resolves would win and render the wrong table.
let schemaToken = 0;

watch(
	() => props.page,
	async (page) => {
		if (!page) return;

		if (page.type === "form") {
			form.setFormConfig(page.schema);
			return;
		}

		if (page.type === "table" || page.type === "cards" || page.type === "tree") {
			const token = ++schemaToken;
			const source = page as DynamicTablePage | DynamicTreePage;

			let schema: any = null;
			try {
				schema = await resolveSchema(source);
			} catch (error) {
				if (token !== schemaToken) return;
				rowsError.value = "Failed to load data.";
				console.error("Error fetching dynamic page schema:", error);
				return;
			}

			if (token !== schemaToken) return;

			rowSchema.value = schema;
			tableColumns.value = new TableColumns(schema);

			// A table seeds its initial sort and page size from the schema, exactly as
			// a hand-written page would (§3, §4). A tree ignores both but costs
			// nothing to seed, and sharing the path keeps one row pipeline.
			tableData.value = useTableData({
				sortColumn: schema?.defaultSort?.column ?? undefined,
				sortDirection: schema?.defaultSort?.direction ?? undefined,
				perPage: schema?.perPage ?? undefined,
			});

			showCards.value = page.type === "cards" || props.asCards;
			// No fetch here on purpose — seeding `tableData` with a fresh object
			// changes the getter the watcher below reads, so the INITIAL load and a
			// later sort/filter/page change go through one code path instead of two
			// (which would fire two requests for every page load).
		}
	},
	{ immediate: true },
);

// Fetch the rows: on first seed, and again on every sort / filter / page change.
//
// Watches `filters` and NOT the whole `tableData`: a fetch writes `totalItems` and
// `totalPages` back onto that same object, so a deep watch over all of it would
// retrigger itself forever. That is the trap `watchTableFilters` exists to document
// — used as a plain `watch` here rather than that helper because the helper is
// deliberately not scope-bound (it is built for stores, which outlive components),
// and an unscoped watcher inside a component leaks one per mount.
watch(
	() => tableData.value?.filters,
	() => {
		void fetchRows();
	},
	{ deep: true },
);

// ---------------------------------------------------------------------------
// Show pages: publish the refresh
// ---------------------------------------------------------------------------

// DynamicShowComponent injects this to re-fetch after an action it performed
// itself (a method link, an action form). Provided here — rather than left to the
// host — so a show rendered as a dynamic page never keeps displaying the state it
// had BEFORE the action.
provide(SHOW_REFRESH, async (): Promise<DynamicShow | null> => {
	await props.reload?.();
	return props.page?.type === "show" ? props.page.schema : null;
});

// ---------------------------------------------------------------------------
// Typed views of the descriptor, so the template stays readable
// ---------------------------------------------------------------------------

const rowsPage = computed(() =>
	props.page && (props.page.type === "table" || props.page.type === "cards")
		? (props.page as DynamicTablePage)
		: null,
);
const treePage = computed(() =>
	props.page?.type === "tree" ? (props.page as DynamicTreePage) : null,
);

function onDynamicEmit(action: ColumnAction | ShowAction): void {
	emit("dynamicEmit", action);
}
</script>

<template>
  <div
    :class="pageBackground ? 'rounded-2xl p-4 sm:p-6' : ''"
    :style="pageBackground">
    <!-- Resolving -->
    <div
      v-if="loading"
      class="flex items-center justify-center py-20 text-gray-400">
      <LucideIcon
        name="LoaderCircle"
        icon-classes="text-primary"
        class="h-8 w-8 animate-spin" />
    </div>

    <template v-else-if="page">
      <!-- form -->
      <DynamicFormComponent
        v-if="page.type === 'form'"
        :dynamic-form="form"
        @success="emit('success', $event)">
        <template
        v-if="$slots.custom"
        #custom="slotProps">
          <slot
            name="custom"
            v-bind="slotProps" />
        </template>
      </DynamicFormComponent>

      <!-- dashboard -->
      <!-- `reload` is passed straight through: a dashboard that polls
           (§12, `refreshInterval`) re-resolves the WHOLE descriptor rather than
           re-fetching a data endpoint of its own, because the figures ARE the
           descriptor here — the same reason a show action refreshes the page
           instead of one field. -->
      <DynamicDashboardComponent
        v-else-if="page.type === 'dashboard'"
        :dashboard="page.schema"
        :reload="reload" />

      <!-- tabbed_form -->
      <DynamicTabbedFormComponent
        v-else-if="page.type === 'tabbed_form'"
        :tabbed-form="page.schema" />

      <!-- show -->
      <DynamicShowComponent
        v-else-if="page.type === 'show'"
        :show="page.schema"
        @action="onDynamicEmit">
        <template
        v-if="$slots.custom"
        #custom="slotProps">
          <slot
            name="custom"
            v-bind="slotProps" />
        </template>
        <template
        v-if="$slots['custom-section']"
        #custom-section="slotProps">
          <slot
            name="custom-section"
            v-bind="slotProps" />
        </template>
      </DynamicShowComponent>

      <!-- tree -->
      <div
        v-else-if="treePage"
        class="space-y-6">
        <!-- `table-columns` is what carries the header's create button (§3.3.1), and a
             tree's schema fills the very same fields — so NOT passing it here was the
             whole reason a tree with a `createUrl` rendered no create button while a
             table with one did. `is-filterable` stays off: a tree filters through its
             own client-side search box, not the filter modal. -->
        <PageTitle
          v-if="page.title"
          :page-title="page.title"
          :page-description="page.description ?? ''"
          :icon="page.icon"
          :table-columns="tableColumns"
          :is-filterable="false" />
        <BaseErrorMessage
          v-if="rowsError"
          :message="rowsError" />
        <DynamicTreeComponent
          v-if="rowSchema"
          :schema="rowSchema"
          :rows="rows"
          :loading="rowsLoading"
          @refresh="fetchRows({ quiet: true })" />
      </div>

      <!-- table / cards -->
      <div
        v-else-if="rowsPage"
        class="space-y-4">
        <PageTitle
          :page-title="page.title ?? ''"
          :page-description="page.description ?? ''"
          :icon="page.icon"
          :table-columns="tableColumns"
          :filters="tableData?.filters?.tableFilters"
          :export-filters="tableData?.filters"
          :search-filters="tableData?.filters"
          @filter-button-clicked="isFilterModalOpen = true" />

        <!-- The schema says this resource can be cards (§3.4), and the two
             components are prop-for-prop identical — so the toggle is a tag swap. -->
        <div
          v-if="canToggleCards"
          class="flex justify-end">
          <button
            type="button"
            class="ui-btn ui-btn--secondary"
            @click="showCards = !showCards">
            <LucideIcon
              :name="showCards ? 'Table' : 'LayoutGrid'"
              class="h-4 w-4" />
          </button>
        </div>

        <BaseErrorMessage
          v-if="rowsError"
          :message="rowsError" />

        <!-- Both are gated on the schema having resolved, exactly as the tree above
             is. `rowSchema` is what seeds `tableColumns` AND `tableData`, and it may
             be a fetch away (a `schemaUrl` page), so rendering before it lands hands
             the table an undefined `tableData` — which it reads during SSR, where a
             watcher never gets to complete. It is also the moment BaseTable captures
             its local copy of that state, so mounting early left a table permanently
             holding the `undefined` it started with. -->
        <DynamicCardGrid
          v-if="rowSchema && showCards"
          :table-columns="tableColumns"
          :table-data="tableData"
          :table-content="rows"
          :loading="rowsLoading"
          :is-filter-modal-open="isFilterModalOpen"
          @close-filter-modal="isFilterModalOpen = false"
          @dynamic-emit="onDynamicEmit" />
        <BaseTable
          v-else-if="rowSchema"
          :table-columns="tableColumns"
          :table-data="tableData"
          :table-content="rows"
          :loading="rowsLoading"
          :is-filter-modal-open="isFilterModalOpen"
          @close-filter-modal="isFilterModalOpen = false"
          @dynamic-emit="onDynamicEmit" />
      </div>

      <!-- html -->
      <DynamicHtmlPage
        v-else-if="page.type === 'html'"
        :html="page.html"
        :title="page.title"
        :description="page.description"
        :icon="page.icon" />
    </template>
  </div>
</template>
