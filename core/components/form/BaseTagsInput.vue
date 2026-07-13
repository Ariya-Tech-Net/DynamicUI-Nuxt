<script setup lang="ts">
import { computed, ref } from "vue";
import { XIcon } from "lucide-vue-next";
import { useDynamicUi } from "../../context";

// Free-text chips (type: "tags"). Submits an ARRAY OF STRINGS.
//
// Unlike a multi-select there is no fixed option set — the user invents the values.
// `suggestions` are autocomplete hints, never a constraint.
const props = withDefaults(
	defineProps<{
		modelValue?: string[] | string | null;
		suggestions?: string[];
		maxTags?: number | null;
		maxLength?: number;
		label?: string;
		placeholder?: string;
		required?: boolean;
		disabled?: boolean;
		error?: string;
		helper?: string;
	}>(),
	{ suggestions: () => [], maxTags: null, maxLength: 50 },
);

const emit = defineEmits<{ "update:modelValue": [value: string[]] }>();

const { tr: t } = useDynamicUi();

const draft = ref("");

// The value can arrive as a real array, or as a JSON/CSV string from a backend that
// stores it in a text column — normalise rather than render "[object Object]".
const tags = computed<string[]>(() => {
	const raw = props.modelValue;
	if (Array.isArray(raw)) {
		return raw.map(String);
	}
	if (typeof raw === "string" && raw.trim()) {
		try {
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed)) {
				return parsed.map(String);
			}
		}
		catch {
			// not JSON — treat it as a comma-separated list
		}
		return raw.split(",").map((s) => s.trim()).filter(Boolean);
	}
	return [];
});

const isFull = computed(() => !!props.maxTags && tags.value.length >= props.maxTags);

const available = computed(() =>
	props.suggestions.filter((s) => !tags.value.some((t2) => t2.toLowerCase() === s.toLowerCase())),
);

function add(raw: string) {
	const value = raw.trim().slice(0, props.maxLength);
	if (!value || props.disabled || isFull.value) {
		return;
	}
	// Case-insensitive dedupe: "PHP" and "php" as two separate chips is never what
	// the user meant, and it quietly doubles the rows in whatever they filter by.
	if (tags.value.some((t2) => t2.toLowerCase() === value.toLowerCase())) {
		draft.value = "";
		return;
	}
	emit("update:modelValue", [...tags.value, value]);
	draft.value = "";
}

function removeAt(index: number) {
	if (props.disabled) {
		return;
	}
	emit("update:modelValue", tags.value.filter((_, i) => i !== index));
}

function onKeydown(event: KeyboardEvent) {
	if (event.key === "Enter" || event.key === ",") {
		// Enter must not submit the surrounding form — it means "commit this chip".
		event.preventDefault();
		add(draft.value);
		return;
	}
	// Backspace on an empty box deletes the last chip — the standard chip-input idiom.
	if (event.key === "Backspace" && !draft.value && tags.value.length) {
		removeAt(tags.value.length - 1);
	}
}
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

    <div
      class="ui-input flex flex-wrap items-center gap-1.5"
      :class="[error ? 'ui-input--error' : '', disabled ? 'ui-input--disabled' : '']">
      <span
        v-for="(tag, index) in tags"
        :key="`${tag}-${index}`"
        class="inline-flex items-center gap-1 rounded-full bg-primary py-1 ps-3 pe-1.5 text-xs font-semibold text-white">
        {{ tag }}
        <button
          v-if="!disabled"
          type="button"
          class="flex h-4 w-4 items-center justify-center rounded-full transition hover:bg-black/20"
          :aria-label="t('ui.remove', 'Remove')"
          @click="removeAt(index)">
          <XIcon class="h-3 w-3" />
        </button>
      </span>

      <input
        v-model="draft"
        type="text"
        class="min-w-[8rem] flex-1 border-0 bg-transparent p-0 text-sm outline-none focus:ring-0 disabled:cursor-not-allowed"
        :maxlength="maxLength"
        :disabled="disabled || isFull"
        :placeholder="isFull
          ? t('ui.tags_full', 'Limit reached')
          : (placeholder ?? t('ui.tags_placeholder', 'Type and press Enter'))"
        :list="suggestions.length ? `${label}-suggestions` : undefined"
        @keydown="onKeydown"
        @blur="add(draft)">

      <datalist
        v-if="suggestions.length"
        :id="`${label}-suggestions`">
        <option
          v-for="s in available"
          :key="s"
          :value="s" />
      </datalist>
    </div>

    <p
      v-if="maxTags"
      class="mt-1 text-xs text-gray-400">
      {{ tags.length }}/{{ maxTags }}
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
