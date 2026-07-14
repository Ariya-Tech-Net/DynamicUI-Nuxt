<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from "lucide-vue-next";
import { useDynamicUi } from "../../context";

// Host translator (falls back to the English string passed as the 2nd arg).
const { tr } = useDynamicUi();

interface Props
{
  totalItems: number;
  itemsPerPage?: number;
  currentPage: number;
  maxVisiblePages?: number;
}

const props = withDefaults(defineProps<Props>(), {
  itemsPerPage: 10,
  maxVisiblePages: 5,
});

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
    Math.max(1, Math.ceil(props.totalItems / props.itemsPerPage))
);

/** Inclusive range of the records visible on the current page. */
const rangeStart = computed(() =>
    props.totalItems === 0 ? 0 : (props.currentPage - 1) * props.itemsPerPage + 1
);
const rangeEnd = computed(() =>
    Math.min(props.currentPage * props.itemsPerPage, props.totalItems)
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

/** Items-per-page choices, always including the current value. */
const perPageOptions = computed(() =>
{
  const base = [10, 20, 50, 100];
  return base.includes(props.itemsPerPage)
      ? base
      : [...base, props.itemsPerPage].sort((a, b) => a - b);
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
  <section id="table-pagintaor"
    class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mx-4 pb-2">
    <!-- Range summary -->
    <p class="text-sm text-gray-600 dark:text-gray-300 order-2 sm:order-1">
      <template v-if="totalItems > 0">
        {{ tr("ui.showing", "Showing") }}
        <span class="font-semibold text-gray-900 dark:text-white">{{ rangeStart }}</span>
        –
        <span class="font-semibold text-gray-900 dark:text-white">{{ rangeEnd }}</span>
        {{ tr("ui.of", "of") }}
        <span class="font-semibold text-gray-900 dark:text-white">{{ totalItems }}</span>
        {{ tr("ui.records", "records") }}
      </template>
      <template v-else>
        {{ tr("ui.no_records", "No records found") }}
      </template>
    </p>

    <div class="flex items-center gap-3 order-1 sm:order-2">
      <!-- Per-page selector. `me-*` (not `mr-*`) so the gap flips correctly in RTL;
           without it the rows-per-page control sits flush against the pager buttons
           and reads as part of them. -->
      <label class="flex items-center gap-2 text-sm text-gray-600 me-3 dark:text-gray-300">
        <span class="hidden md:inline">{{ tr("ui.rows", "Rows") }}</span>
        <select
          v-model.number="itemsPerPageRef"
          aria-label="Rows per page"
          class="rounded-lg border border-gray-300 bg-white py-1.5 pl-2.5 pr-8 text-sm text-gray-700 transition-colors focus:border-primary focus:ring-2 focus:ring-primary/40 dark:border-gray-700 dark:bg-gray-800 dark:text-white">
          <option
            v-for="opt in perPageOptions"
            :key="opt"
            :value="opt">
            {{ opt }}
          </option>
        </select>
      </label>

      <!-- Pager -->
      <nav
        v-if="totalPages > 1"
        aria-label="Pagination"
        class="flex items-center gap-1">
        <!-- First -->
        <button
          type="button"
          aria-label="First page"
          class="paginator-btn"
          :disabled="currentPage === 1"
          @click="goToPage(1)">
          <ChevronsLeftIcon class="h-4 w-4" />
        </button>
        <!-- Prev -->
        <button
          type="button"
          aria-label="Previous page"
          class="paginator-btn"
          :disabled="currentPage === 1"
          @click="goToPage(currentPage - 1)">
          <ChevronLeftIcon class="h-4 w-4" />
        </button>

        <!-- Page numbers -->
        <template
          v-for="(item, index) in pageItems"
          :key="`${item}-${index}`">
          <span
            v-if="item === '…'"
            class="px-1.5 text-gray-400 select-none">
            …
          </span>
          <button
            v-else
            type="button"
            :aria-label="`Page ${item}`"
            :aria-current="item === currentPage ? 'page' : undefined"
            class="paginator-btn"
            :class="item === currentPage
              ? 'bg-primary text-white border-primary hover:bg-primary dark:bg-primary-dark dark:border-primary-dark'
              : ''"
            @click="goToPage(item as number)">
            {{ item }}
          </button>
        </template>

        <!-- Next -->
        <button
          type="button"
          aria-label="Next page"
          class="paginator-btn"
          :disabled="currentPage === totalPages"
          @click="goToPage(currentPage + 1)">
          <ChevronRightIcon class="h-4 w-4" />
        </button>
        <!-- Last -->
        <button
          type="button"
          aria-label="Last page"
          class="paginator-btn"
          :disabled="currentPage === totalPages"
          @click="goToPage(totalPages)">
          <ChevronsRightIcon class="h-4 w-4" />
        </button>
      </nav>
    </div>
  </section>
</template>

<style scoped>
.paginator-btn {
  @apply inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 transition-colors;
  @apply hover:bg-gray-100 hover:text-gray-900;
  @apply focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50;
  @apply disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white;
  @apply dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700 dark:hover:text-white dark:disabled:hover:bg-gray-800;
}
</style>
