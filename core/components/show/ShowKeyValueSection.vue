<script setup lang="ts">
import { computed } from "vue";
import type { ShowKeyValueSection } from "../../types/DynamicShow";
import ShowField from "./ShowField.vue";
import LucideIcon from "../base/LucideIcon.vue";

const props = defineProps<{ section: ShowKeyValueSection }>();

// Literal class strings (not interpolated) so Tailwind's content scan keeps them.
const gridColsClass: Record<number, string> = {
	1: "sm:grid-cols-1",
	2: "sm:grid-cols-2",
	3: "sm:grid-cols-3",
	4: "sm:grid-cols-4",
};
const colsClass = computed(
	() => gridColsClass[Math.min(Math.max(props.section.columns || 2, 1), 4)] ?? "sm:grid-cols-2",
);

// A field's `colSpan` → a Tailwind class (`sm:col-span-N`), applied only from the
// `sm` breakpoint where the grid becomes multi-column (mobile is a single column,
// so every field is full width there anyway). Literal strings keep Tailwind's JIT
// from purging them, and Tailwind emits `grid-column: span N / span N`, which
// spans reliably — unlike an inline `grid-column: span N` (start only).
const colSpanClass: Record<number, string> = {
	1: "sm:col-span-1",
	2: "sm:col-span-2",
	3: "sm:col-span-3",
	4: "sm:col-span-4",
};
// Accept both the camelCase `colSpan` and a snake_case `col_span` (backend
// serializers differ), so a `->colSpan(2)` field spans regardless of casing.
const fieldSpanClass = (field: any) => {
	const span = field?.colSpan ?? field?.col_span ?? 1;
	return colSpanClass[Math.min(Math.max(Number(span) || 1, 1), 4)] ?? "";
};
</script>

<template>
  <!-- `dashboard-card` is a theme surface, so a show section follows the active UI
       theme instead of carrying a hard-coded card of its own. -->
  <section class="dashboard-card p-4 sm:p-5">
    <header
      v-if="section.title"
      class="mb-4 flex items-center gap-2.5">
      <span
        v-if="section.icon"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-primary-light">
        <LucideIcon
          :name="section.icon"
          icon-classes=""
          class="h-4 w-4" />
      </span>
      <h3 class="text-base font-semibold text-gray-900 dark:text-white">
        {{ section.title }}
      </h3>
    </header>

    <!-- Each field is a soft tile, label over value: scannable as a grid, and no
         value floating in whitespace with nothing tying it to its label. -->
    <div
      class="grid grid-cols-1 gap-3"
      :class="colsClass">
      <div
        v-for="(field, i) in section.fields"
        :key="i"
        class="dui-show-tile"
        :class="fieldSpanClass(field)">
        <ShowField :field="field" />
      </div>
    </div>
  </section>
</template>
