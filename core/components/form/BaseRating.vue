<script setup lang="ts">
import { ref } from "vue";
import { XIcon } from "lucide-vue-next";
import StarRating from "../base/StarRating.vue";
import { useDynamicUi } from "../../context";

// The rating FORM input (type: "rating"). Submits a plain number.
const props = withDefaults(
	defineProps<{
		modelValue?: number | string | null;
		max?: number;
		allowHalf?: boolean;
		label?: string;
		required?: boolean;
		disabled?: boolean;
		error?: string;
		helper?: string;
	}>(),
	{ max: 5, allowHalf: false },
);

const emit = defineEmits<{ "update:modelValue": [value: number | null] }>();

const { tr: t } = useDynamicUi();

const preview = ref<number | null>(null);

const onSelect = (value: number) => {
	if (props.disabled) {
		return;
	}
	// Clicking the current score again clears it — otherwise a rating is a one-way
	// door: once a star is clicked there is no way back to "not rated", and an
	// optional field can never be emptied again.
	emit("update:modelValue", Number(props.modelValue) === value ? null : value);
};

const onHover = (value: number | null) => {
	preview.value = props.disabled ? null : value;
};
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

    <div class="flex items-center gap-3">
      <StarRating
        :value="modelValue"
        :preview="preview"
        :max="max"
        size="h-7 w-7"
        :interactive="!disabled"
        @select="onSelect"
        @hover="onHover" />

      <span class="text-sm font-medium tabular-nums text-gray-500 dark:text-gray-400">
        {{ modelValue ? `${modelValue}/${max}` : "—" }}
      </span>

      <button
        v-if="modelValue && !disabled"
        type="button"
        class="flex h-6 w-6 items-center justify-center rounded-full text-gray-400 transition hover:bg-red-500/10 hover:text-red-500"
        :aria-label="t('ui.clear', 'Clear')"
        @click="emit('update:modelValue', null)">
        <XIcon class="h-4 w-4" />
      </button>
    </div>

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
