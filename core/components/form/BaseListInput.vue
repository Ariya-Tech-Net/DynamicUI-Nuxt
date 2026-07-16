<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, XIcon } from "lucide-vue-next";
import { useDynamicUi } from "../../context";

// A list of single values (form type "list"). Submits a plain ARRAY of scalars:
//
//   { "features": ["Fast delivery", "Cold storage", "24/7 support"] }
//
// i.e. the classic `features[]` / `names[]` field.
//
// Not the same as `tags`, which it superficially resembles: tags are chips for short
// free-text keywords typed inline (Enter/comma to commit), and they dedupe. A list is
// a column of real input boxes — one per row — so each item can be a sentence, can be
// edited in place afterwards, and duplicates are allowed. Reach for `tags` for
// keywords, `list` for content.
//
// Order is data here (a features list reads top-to-bottom), so rows carry move
// up/down controls and the array is submitted in the order shown.
const props = withDefaults(
	defineProps<{
		modelValue?: string[] | number[] | string | null;
		/** The row control: "string" (default), "number", "email", "url", or "textarea". */
		itemType?: "string" | "number" | "email" | "url" | "textarea";
		/** Cap on the number of rows. Null ⇒ unlimited. */
		maxItems?: number | null;
		/** Rows that must exist — the remove button stops here. */
		minItems?: number;
		/** Max characters per row. */
		maxLength?: number;
		/** Text on the add button. */
		addLabel?: string;
		label?: string;
		placeholder?: string;
		required?: boolean;
		disabled?: boolean;
		error?: string;
		helper?: string;
	}>(),
	{ itemType: "string", maxItems: null, minItems: 0, maxLength: 255 },
);

const emit = defineEmits<{ "update:modelValue": [value: (string | number)[]] }>();

const { tr: t } = useDynamicUi();

// The editable rows. This is UI state and MAY hold blanks — a freshly-added empty row
// has to exist for the user to type into. It is not the value; see `clean()`.
const rows = ref<string[]>([]);

// The value can arrive as a real array, or as a JSON/CSV string from a backend that
// keeps it in a text column — normalise rather than render "[object Object]".
const normalize = (raw: unknown): string[] => {
	if (Array.isArray(raw)) {
		return raw.map((v) => String(v ?? ""));
	}
	if (typeof raw === "string" && raw.trim()) {
		try {
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed)) {
				return parsed.map((v) => String(v ?? ""));
			}
		}
		catch {
			// not JSON — treat it as a comma-separated list
		}
		return raw.split(",").map((s) => s.trim()).filter(Boolean);
	}
	return [];
};

/**
 * The rows as a VALUE: blanks dropped, numbers cast.
 *
 * Blank rows are deliberately not submitted. An empty row is the affordance for typing
 * the next item — sending it would put `""` in the column, and `required` would pass on
 * a list the user never actually filled in.
 */
const clean = (list: string[]): (string | number)[] => {
	const kept = list.map((v) => v.trim()).filter((v) => v !== "");
	return props.itemType === "number" ? kept.map((v) => Number(v)) : kept;
};

/**
 * Seed from the incoming value, but never clobber typing in progress. The guard
 * compares the incoming value with what we last emitted: when the parent is simply
 * echoing our own emit back, the rows are left exactly as they are — blanks included.
 */
const seed = () => {
	const incoming = normalize(props.modelValue);
	if (JSON.stringify(incoming) === JSON.stringify(clean(rows.value).map(String))) {
		return;
	}
	rows.value = incoming.length ? [...incoming] : [""];
};

watch(() => props.modelValue, seed, { immediate: true, deep: true });

const commit = () => emit("update:modelValue", clean(rows.value));

const isFull = computed(() => !!props.maxItems && rows.value.length >= props.maxItems);
const canRemove = computed(() => rows.value.length > Math.max(props.minItems, 1));

function add() {
	if (props.disabled || isFull.value) {
		return;
	}
	rows.value = [...rows.value, ""];
	// No commit — an empty row adds nothing to the value until it is typed into.
}

function removeAt(index: number) {
	if (props.disabled || !canRemove.value) {
		return;
	}
	rows.value = rows.value.filter((_, i) => i !== index);
	commit();
}

function move(from: number, to: number) {
	if (props.disabled || to < 0 || to >= rows.value.length) {
		return;
	}
	const next = [...rows.value];
	const [row] = next.splice(from, 1);
	next.splice(to, 0, row);
	rows.value = next;
	commit();
}

// Enter adds the next row rather than submitting the form — in a list, Enter means
// "and another", which is what every list UI has trained people to expect.
function onEnter(index: number) {
	if (index === rows.value.length - 1) {
		add();
	}
}
</script>

<template>
  <div>
    <label
      v-if="label"
      class="mb-1.5 block text-start text-sm font-medium text-gray-700 dark:text-gray-200">
      {{ label }}
      <span
        v-if="required"
        class="text-red-500">*</span>
    </label>

    <div class="space-y-2">
      <div
        v-for="(row, index) in rows"
        :key="index"
        class="flex items-start gap-2">
        <span class="mt-3 w-4 shrink-0 text-xs font-semibold tabular-nums text-gray-400">
          {{ index + 1 }}
        </span>

        <textarea
          v-if="itemType === 'textarea'"
          v-model="rows[index]"
          rows="2"
          class="ui-input flex-1"
          :class="error ? 'ui-input--error' : ''"
          :maxlength="maxLength"
          :disabled="disabled"
          :placeholder="placeholder"
          @input="commit" />
        <input
          v-else
          v-model="rows[index]"
          :type="itemType === 'number' ? 'number' : itemType === 'email' ? 'email' : itemType === 'url' ? 'url' : 'text'"
          class="ui-input flex-1"
          :class="error ? 'ui-input--error' : ''"
          :maxlength="itemType === 'number' ? undefined : maxLength"
          :disabled="disabled"
          :placeholder="placeholder"
          @input="commit"
          @keydown.enter.prevent="onEnter(index)">

        <div class="mt-1 flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            class="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 transition hover:bg-primary/10 hover:text-primary disabled:opacity-30 disabled:hover:bg-transparent"
            :disabled="disabled || index === 0"
            :aria-label="t('ui.move_up', 'Move up')"
            @click="move(index, index - 1)">
            <ChevronUpIcon class="h-4 w-4" />
          </button>
          <button
            type="button"
            class="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 transition hover:bg-primary/10 hover:text-primary disabled:opacity-30 disabled:hover:bg-transparent"
            :disabled="disabled || index === rows.length - 1"
            :aria-label="t('ui.move_down', 'Move down')"
            @click="move(index, index + 1)">
            <ChevronDownIcon class="h-4 w-4" />
          </button>
          <button
            type="button"
            class="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-30 disabled:hover:bg-transparent"
            :disabled="disabled || !canRemove"
            :aria-label="t('ui.remove', 'Remove')"
            @click="removeAt(index)">
            <XIcon class="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>

    <button
      v-if="!disabled && !isFull"
      type="button"
      class="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-primary transition hover:bg-primary/10"
      @click="add">
      <PlusIcon class="h-4 w-4" />
      {{ addLabel ?? t("ui.add_item", "Add") }}
    </button>

    <p
      v-if="maxItems"
      class="mt-1 text-xs text-gray-400">
      {{ rows.filter((r) => r.trim()).length }}/{{ maxItems }}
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
