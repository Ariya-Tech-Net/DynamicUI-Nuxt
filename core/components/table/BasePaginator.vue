<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  Rows3Icon,
  Rows4Icon,
} from "lucide-vue-next";
import { useTableDensity } from "../../composables/useTableDensity";
import { useDynamicUi } from "../../context";

// Host translator (falls back to the English string passed as the 2nd arg).
const { tr } = useDynamicUi();

interface Props
{
  totalItems: number;
  itemsPerPage?: number;
  currentPage: number;
  maxVisiblePages?: number;
  /**
   * Offer "All" in the rows-per-page select, capped at this many rows (§3.8) —
   * `table_data.showAllLimit`. Null ⇒ not offered. "All" is sent as `per_page: 0`.
   */
  showAllLimit?: number | null;
  /**
   * Nothing loaded yet (the table is showing skeleton rows). The range summary is
   * blanked rather than printing the placeholder total — "1 – 1 of 1" on a table
   * that is about to show 4,000 rows.
   */
  pending?: boolean;
  /** Show the compact/comfortable row toggle (a table; not the cards grid). */
  showDensity?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  itemsPerPage: 10,
  maxVisiblePages: 5,
  showAllLimit: null,
  showDensity: false,
});

const { density, toggle: toggleDensity } = useTableDensity();

/** The `per_page` value that means "All". */
const SHOW_ALL = 0;

/**
 * The page size the SERVER actually used. For "All" that is the table's cap, not
 * the row count: a table bigger than the cap keeps paging at the cap, and dividing
 * by `0` (or pretending every row fit on one page) would hide the pages that
 * exist. With no cap known, "All" means every row.
 */
const effectivePerPage = computed(() =>
    props.itemsPerPage === SHOW_ALL
        ? (props.showAllLimit ?? Math.max(1, props.totalItems))
        : Math.max(1, props.itemsPerPage)
);

// `update:itemsPerPage`, NOT `update:ItemsPerPage`. A parent writes
// `@update:items-per-page`, which the template compiler camelizes to the prop
// `onUpdate:itemsPerPage` — an emit of `update:ItemsPerPage` resolves to
// `onUpdate:ItemsPerPage` and matches nothing, so rows-per-page silently never
// reached the parent.
const emit = defineEmits<{
  (e: "update:currentPage", value: number): void;
  (e: "update:itemsPerPage", value: number): void;
}>();

const totalPages = computed(() =>
    Math.max(1, Math.ceil(props.totalItems / effectivePerPage.value))
);

/** Inclusive range of the records visible on the current page. */
const rangeStart = computed(() =>
    props.totalItems === 0 ? 0 : (props.currentPage - 1) * effectivePerPage.value + 1
);
const rangeEnd = computed(() =>
    Math.min(props.currentPage * effectivePerPage.value, props.totalItems)
);

function goToPage(page: number)
{
  if (page < 1 || page > totalPages.value || page === props.currentPage)
  {
    return;
  }
  emit("update:currentPage", page);
}

/** Build the visible page list with ellipsis markers for large page counts. */
const pageItems = computed<(number | "…")[]>(() =>
{
  const total = totalPages.value;
  const current = props.currentPage;
  const range = (start: number, end: number) =>
      Array.from({ length: end - start + 1 }, (_, i) => start + i);

  // Show every page while they comfortably fit.
  if (total <= 7)
  {
    return range(1, total);
  }
  if (current <= 4)
  {
    return [...range(1, 5), "…", total];
  }
  if (current >= total - 3)
  {
    return [1, "…", ...range(total - 4, total)];
  }
  return [1, "…", current - 1, current, current + 1, "…", total];
});

/**
 * Items-per-page choices, always including the current value, then "All" when the
 * table offers it (or is already showing it — a table that stops offering it must
 * not leave the select on a value it has no option for).
 */
const perPageOptions = computed<Array<{ value: number; label: string }>>(() =>
{
  const base = [10, 20, 50, 100];
  const sizes = props.itemsPerPage === SHOW_ALL || base.includes(props.itemsPerPage)
      ? base
      : [...base, props.itemsPerPage].sort((a, b) => a - b);
  const options = sizes.map((n) => ({ value: n, label: String(n) }));
  if (props.showAllLimit || props.itemsPerPage === SHOW_ALL)
  {
    options.push({ value: SHOW_ALL, label: tr("ui.all", "All") });
  }
  return options;
});

const itemsPerPageRef = ref(props.itemsPerPage);
watch(() => props.itemsPerPage, (val) => { itemsPerPageRef.value = val; });
watch(itemsPerPageRef, (val) =>
{
  emit("update:itemsPerPage", Number(val));
  // Jump back to the first page so the new page size starts cleanly.
  if (props.currentPage !== 1)
  {
    emit("update:currentPage", 1);
  }
});
</script>

<template>
  <!-- Every class here is a THEME hook (`ui-pager*`, see main.css): the pager used
       to be styled in this file's scoped CSS, so it looked the same — and looked
       bolted on — whichever theme the rest of the table was in.
       `id` kept as-is (typo included): a host stylesheet may target it. -->
  <section
    id="table-pagintaor"
    class="ui-pager flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <!-- Range summary -->
    <p class="ui-pager-info order-2 sm:order-1">
      <template v-if="pending">
        &nbsp;
      </template>
      <template v-else-if="totalItems > 0">
        {{ tr("ui.showing", "Showing") }}
        <strong>{{ rangeStart }}</strong>
        –
        <strong>{{ rangeEnd }}</strong>
        {{ tr("ui.of", "of") }}
        <strong>{{ totalItems }}</strong>
        {{ tr("ui.records", "records") }}
      </template>
      <template v-else>
        {{ tr("ui.no_records", "No records found") }}
      </template>
    </p>

    <div class="order-1 flex flex-wrap items-center justify-between gap-3 sm:order-2 sm:justify-end">
      <!-- Row density. The icon shows what a click switches TO. -->
      <button
        v-if="showDensity"
        type="button"
        class="ui-pager-btn ui-tip"
        :data-tip="density === 'compact' ? tr('ui.default_row_height', 'Default row height') : tr('ui.compact_row_height', 'Compact row height')"
        :aria-label="density === 'compact' ? tr('ui.default_row_height', 'Default row height') : tr('ui.compact_row_height', 'Compact row height')"
        :aria-pressed="density === 'compact'"
        @click="toggleDensity">
        <Rows3Icon
          v-if="density === 'compact'"
          class="h-4 w-4" />
        <Rows4Icon
          v-else
          class="h-4 w-4" />
      </button>

      <!-- Per-page selector. `gap` on the parent (logical), so the spacing flips
           correctly in RTL; the select's own padding is logical (`ps`/`pe`) in every
           theme for the same reason. -->
      <label class="ui-pager-info flex items-center gap-2">
        <span class="hidden md:inline">{{ tr("ui.rows", "Rows") }}</span>
        <select
          v-model.number="itemsPerPageRef"
          :aria-label="tr('ui.rows_per_page', 'Rows per page')"
          class="ui-pager-select">
          <option
            v-for="opt in perPageOptions"
            :key="opt.value"
            :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </label>

      <!-- Pager. The chevrons are mirrored under RTL (`rtl:rotate-180`): "previous"
           points toward the START of the line, which is the right-hand side in
           Arabic — unmirrored, the arrows pointed the opposite way to the pages. -->
      <nav
        v-if="totalPages > 1"
        :aria-label="tr('ui.pagination', 'Pagination')"
        class="ui-pager-nav flex items-center">
        <button
          type="button"
          :aria-label="tr('ui.first_page', 'First page')"
          class="ui-pager-btn"
          :disabled="currentPage === 1"
          @click="goToPage(1)">
          <ChevronsLeftIcon class="h-4 w-4 rtl:rotate-180" />
        </button>
        <button
          type="button"
          :aria-label="tr('ui.previous_page', 'Previous page')"
          class="ui-pager-btn"
          :disabled="currentPage === 1"
          @click="goToPage(currentPage - 1)">
          <ChevronLeftIcon class="h-4 w-4 rtl:rotate-180" />
        </button>

        <template
          v-for="(item, index) in pageItems"
          :key="`${item}-${index}`">
          <span
            v-if="item === '…'"
            class="ui-pager-gap"
            aria-hidden="true">
            …
          </span>
          <button
            v-else
            type="button"
            :aria-label="`Page ${item}`"
            :aria-current="item === currentPage ? 'page' : undefined"
            class="ui-pager-btn tabular-nums"
            :class="item === currentPage ? 'ui-pager-btn--active' : ''"
            @click="goToPage(item as number)">
            {{ item }}
          </button>
        </template>

        <button
          type="button"
          :aria-label="tr('ui.next_page', 'Next page')"
          class="ui-pager-btn"
          :disabled="currentPage === totalPages"
          @click="goToPage(currentPage + 1)">
          <ChevronRightIcon class="h-4 w-4 rtl:rotate-180" />
        </button>
        <button
          type="button"
          :aria-label="tr('ui.last_page', 'Last page')"
          class="ui-pager-btn"
          :disabled="currentPage === totalPages"
          @click="goToPage(totalPages)">
          <ChevronsRightIcon class="h-4 w-4 rtl:rotate-180" />
        </button>
      </nav>
    </div>
  </section>
</template>
