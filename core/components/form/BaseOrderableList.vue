<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ChevronDownIcon, ChevronUpIcon, GripVerticalIcon } from "lucide-vue-next";
import type { OrderableListItem, OrderedItem } from "../../types/IDynamicForm";
import { useDragOrder } from "../../composables/useDragOrder";
import { useDynamicUi } from "../../context";

// A drag-sortable list (form input type "orderable_list", NUXT_INTEGRATION.md §2.6).
//
// It submits the ORDER, not the items: `[{ id, index }, …]`. The index is sent
// explicitly rather than implied by array position, so the payload still means the
// right thing after any re-serialisation (a PHP associative array, a JSON round
// trip, a queue) — array order is not something to bet the sort column on.
//
// Drag is not the only way to reorder. HTML5 drag-and-drop does not fire on touch
// devices, so every row also carries move up/down buttons: usable on a phone, and
// operable from the keyboard.
const props = withDefaults(
	defineProps<{
		items?: OrderableListItem[];
		/** The current order. Absent/empty ⇒ the items' own order is used. */
		modelValue?: OrderedItem[] | null;
		label?: string;
		required?: boolean;
		disabled?: boolean;
		error?: string;
		helper?: string;
	}>(),
	{ items: () => [] },
);

const emit = defineEmits<{ "update:modelValue": [value: OrderedItem[]] }>();

const { tr: t } = useDynamicUi();

// The working order, as a list of items.
const ordered = ref<OrderableListItem[]>([]);

/** Seed from modelValue when the backend supplies a saved order; else schema order. */
const seed = () => {
	const items = props.items ?? [];
	const saved = props.modelValue;

	if (!saved?.length) {
		ordered.value = [...items];
		return;
	}

	const rank = new Map(saved.map((o) => [String(o.id), o.index]));
	// Items with no saved position sort last, keeping their schema order — a newly
	// added item shouldn't silently jump to the front.
	ordered.value = [...items].sort((a, b) => {
		const ra = rank.get(String(a.id)) ?? Number.MAX_SAFE_INTEGER;
		const rb = rank.get(String(b.id)) ?? Number.MAX_SAFE_INTEGER;
		return ra - rb;
	});
};

const commit = () => {
	// The FULL list, every time — every item's id with its index, not just the ones
	// that moved. The server rewrites the whole order in one pass, so a partial list
	// would leave the untouched rows holding stale positions.
	emit(
		"update:modelValue",
		ordered.value.map((item, index) => ({ id: item.id, index })),
	);
};

watch(
	() => [props.items, props.modelValue],
	() => {
		seed();
		// Publish the starting order immediately. Without this the field only ever
		// emits after a drag — so a user who accepts the order as-is and hits Save
		// submits NOTHING for this field, and the backend sees no order at all.
		if (!props.modelValue || !(props.modelValue as any[]).length) {
			commit();
		}
	},
	{ immediate: true, deep: true },
);

const moveTo = (from: number, to: number) => {
	if (props.disabled || to < 0 || to >= ordered.value.length || from === to) {
		return;
	}
	const next = [...ordered.value];
	const [item] = next.splice(from, 1);
	next.splice(to, 0, item);
	ordered.value = next;
	commit();
};

const drag = useDragOrder();

const indexOf = (id: string) => ordered.value.findIndex((i) => String(i.id) === id);

function onDrop(event: DragEvent) {
	const dropped = drag.drop(event);
	if (!dropped) {
		return;
	}

	const from = indexOf(dropped.id);
	let to = indexOf(dropped.target.id);
	if (from < 0 || to < 0) {
		return;
	}

	if (dropped.target.position === "after") {
		to += 1;
	}
	// Removing the dragged item first shifts every later index down by one.
	if (from < to) {
		to -= 1;
	}

	moveTo(from, to);
}

const hasItems = computed(() => ordered.value.length > 0);
</script>

<template>
  <div>
    <label
      v-if="label"
      class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>

    <ul
      v-if="hasItems"
      class="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 dark:divide-white/10 dark:border-white/10">
      <li
        v-for="(item, index) in ordered"
        :key="item.id"
        class="relative flex items-center gap-3 bg-white px-3 py-2.5 transition dark:bg-gray-900"
        :class="[
          drag.isDragging(String(item.id)) ? 'opacity-40' : 'hover:bg-gray-50 dark:hover:bg-white/5',
          disabled ? 'cursor-not-allowed opacity-60' : '',
        ]"
        :draggable="!disabled"
        @dragstart="drag.start($event, item.id)"
        @dragover="drag.over($event, item.id)"
        @dragleave="drag.leave(item.id)"
        @dragend="drag.end()"
        @drop="onDrop">
        <span
          v-if="drag.dropHint(String(item.id)) === 'before'"
          class="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-primary" />
        <span
          v-if="drag.dropHint(String(item.id)) === 'after'"
          class="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-primary" />

        <GripVerticalIcon
          class="h-4 w-4 shrink-0 text-gray-300 dark:text-gray-600"
          :class="disabled ? '' : 'cursor-grab'" />

        <span class="w-6 shrink-0 text-xs font-semibold text-gray-400">{{ index + 1 }}</span>

        <img
          v-if="item.image"
          :src="item.image"
          alt=""
          class="h-9 w-9 shrink-0 rounded-lg object-cover">

        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-medium text-gray-900 dark:text-white">
            {{ item.label }}
          </p>
          <p
            v-if="item.description"
            class="truncate text-xs text-gray-500 dark:text-gray-400">
            {{ item.description }}
          </p>
        </div>

        <!-- Touch + keyboard path. HTML5 drag never fires on touch. -->
        <div class="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            class="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 transition hover:bg-primary/10 hover:text-primary disabled:opacity-30 disabled:hover:bg-transparent"
            :disabled="disabled || index === 0"
            :aria-label="t('ui.move_up', 'Move up')"
            @click="moveTo(index, index - 1)">
            <ChevronUpIcon class="h-4 w-4" />
          </button>
          <button
            type="button"
            class="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 transition hover:bg-primary/10 hover:text-primary disabled:opacity-30 disabled:hover:bg-transparent"
            :disabled="disabled || index === ordered.length - 1"
            :aria-label="t('ui.move_down', 'Move down')"
            @click="moveTo(index, index + 1)">
            <ChevronDownIcon class="h-4 w-4" />
          </button>
        </div>
      </li>
    </ul>

    <p
      v-else
      class="rounded-xl border border-dashed border-gray-200 px-3 py-6 text-center text-sm text-gray-400 dark:border-white/10">
      {{ t("ui.no_data", "No data available") }}
    </p>

    <p
      v-if="helper && !error"
      class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
      {{ helper }}
    </p>
    <p
      v-if="error"
      class="mt-1.5 text-xs text-red-500">
      {{ error }}
    </p>
  </div>
</template>
