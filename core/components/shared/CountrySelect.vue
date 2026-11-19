<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Check, ChevronDown, Search } from "lucide-vue-next";
import { useDynamicUi } from "../../context";
import CountryFlagIcon from "./CountryFlagIcon.vue";

// A country dropdown with flags (§18.4). Past a handful of countries it grows a
// search box matching the name or the ISO code. Rows are `{id, name, code}`, the
// shape the APIs already send for countries — the same rows the Flutter twin takes.
export interface CountryRow { id: string | number; name: string; code: string }

const model = defineModel<string | number | null>({ default: null });
const props = withDefaults(defineProps<{ countries: CountryRow[]; placeholder?: string; error?: boolean }>(), { placeholder: "", error: false });
const { tr: t } = useDynamicUi();

const SEARCH_FROM = 7;
const open = ref(false);
const query = ref("");
const root = ref<HTMLElement | null>(null);
const selected = computed(() => props.countries.find((c) => String(c.id) === String(model.value)) ?? null);
const filtered = computed(() => {
	const q = query.value.trim().toLowerCase();
	return q ? props.countries.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q) : props.countries;
});
watch(open, (v) => !v && (query.value = ""));
const pick = (c: CountryRow) => {
	model.value = c.id;
	open.value = false;
};
const outside = (e: MouseEvent) => root.value && !root.value.contains(e.target as Node) && (open.value = false);
onMounted(() => document.addEventListener("mousedown", outside));
onBeforeUnmount(() => document.removeEventListener("mousedown", outside));
</script>

<template>
  <div
    ref="root"
    class="relative"
    @keydown.esc="open = false">
    <button
      type="button"
      class="flex w-full items-center gap-2.5 rounded-xl border bg-white px-3 py-2.5 text-start text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 dark:bg-gray-800 dark:text-white"
      :class="error ? 'border-red-400' : 'border-gray-200 dark:border-white/10'"
      :aria-expanded="open"
      @click="open = !open">
      <template v-if="selected">
        <CountryFlagIcon
          :country="selected.code"
          size="small"
          class="shrink-0" />
        <span class="min-w-0 flex-1 truncate font-semibold">{{ selected.name }}</span>
      </template>
      <span
        v-else
        class="min-w-0 flex-1 truncate text-gray-400">{{ placeholder || t("ui.country") }}</span>
      <ChevronDown class="size-4 shrink-0 text-gray-400" />
    </button>
    <div
      v-if="open"
      class="absolute inset-x-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-xl dark:border-white/10 dark:bg-gray-800">
      <div
        v-if="countries.length >= SEARCH_FROM"
        class="flex items-center gap-2 border-b border-gray-100 px-3 py-2 dark:border-white/10">
        <Search class="size-4 shrink-0 text-gray-400" />
        <input
          v-model="query"
          type="search"
          class="w-full border-0 bg-transparent p-0 text-sm outline-none focus:ring-0 dark:text-white"
          :placeholder="t('ui.search')">
      </div>
      <ul
        class="max-h-60 overflow-y-auto py-1"
        role="listbox">
        <li
          v-for="c in filtered"
          :key="String(c.id)"
          role="option"
          :aria-selected="String(c.id) === String(model)"
          class="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-primary/5 hover:text-primary dark:text-gray-200"
          @click="pick(c)">
          <CountryFlagIcon
            :country="c.code"
            size="small"
            class="shrink-0" />
          <span
            class="min-w-0 flex-1 truncate"
            :class="String(c.id) === String(model) ? 'font-semibold' : ''">{{ c.name }}</span>
          <Check
            v-if="String(c.id) === String(model)"
            class="size-4 shrink-0 text-primary" />
        </li>
        <li
          v-if="!filtered.length"
          class="px-3 py-2 text-sm text-gray-400">{{ t("ui.no_results") }}</li>
      </ul>
    </div>
  </div>
</template>
